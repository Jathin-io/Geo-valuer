import { useEffect, useMemo, useRef, useState, FormEvent } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowLeft,
  Compass,
  Download,
  Eye,
  Layers,
  LocateFixed,
  MapPin,
  Plus,
  Radar,
  Trash2,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  FileText,
  Loader2,
  Pencil,
  Upload,
  X,
} from 'lucide-react';
import {
  LandType,
  PinCategory,
  ValuationPin,
  exportPinsToCsv,
  formatINR,
  getStoreNotice,
  valuationRepo,
} from '../services/valuationStore';
import {
  UploadedFileMetadata,
  scanValuationReport,
} from '../services/reportScanner';
import { haversineDistanceKm, parseLocationInput } from '../utils/geoParser';
import { ReportPreviewModal } from './ReportPreviewModal';

interface GeoValuerAppProps {
  onBackHome: () => void;
  initialFocusCoords?: { lat: number; lng: number } | null;
  initialEditPin?: ValuationPin | null;
  onClearInitialEditPin?: () => void;
  userEmail: string | null;
  onOpenAuth: (mode: 'app' | 'login') => void;
}

const LAND_TYPES: LandType[] = [
  'Residential',
  'Agricultural',
  'Commercial',
  'Industrial',
  'Open Plot / Layout',
];

const RADIUS_OPTIONS = [1, 2, 5] as const;

const CATEGORY_META: Record<PinCategory, { label: string; color: string }> = {
  direct: { label: 'Direct Assessment', color: '#10B981' },
  enquiry: { label: 'Local Enquiry', color: '#F59E0B' },
  custom: { label: 'Custom Pin', color: '#0EA5E9' },
};

const CUSTOM_COLOR_SWATCHES = ['#0EA5E9', '#EF4444', '#14B8A6', '#EAB308', '#EC4899'];

function formatCompactINR(ratePerCent: number): string {
  if (ratePerCent >= 100000) {
    const lakhs = ratePerCent / 100000;
    return `₹${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(1)}L/cent`;
  }
  if (ratePerCent >= 1000) {
    const k = Math.round(ratePerCent / 1000);
    return `₹${k}K/cent`;
  }
  return `₹${ratePerCent}/cent`;
}

function getPinColor(pin: ValuationPin): string {
  if (pin.category === 'enquiry') return CATEGORY_META.enquiry.color;
  if (pin.category === 'custom') return pin.customCategoryColor || CATEGORY_META.custom.color;
  return CATEGORY_META.direct.color;
}

function createCategoryPinIcon(color: string, zoomValueLabel?: string | null): L.DivIcon {
  const badgeHtml = zoomValueLabel
    ? `<div style="position:absolute;bottom:34px;left:50%;transform:translateX(-50%);white-space:nowrap;padding:2px 7px;border-radius:9999px;background:rgba(15,23,42,0.92);color:#ffffff;border:1px solid ${color};font-family:Inter,sans-serif;font-size:10px;font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,0.45);pointer-events:none;">${escapeHtml(zoomValueLabel)}</div>`
    : '';

  return L.divIcon({
    className: 'gv-category-pin',
    html: `
      <div style="position:relative;width:28px;height:34px;display:flex;align-items:flex-end;justify-content:center;">
        ${badgeHtml}
        <svg width="26" height="34" viewBox="0 0 26 34" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 5px rgba(0,0,0,0.5));">
          <path d="M13 1C6.925 1 2 5.925 2 12C2 19.75 13 33 13 33C13 33 24 19.75 24 12C24 5.925 19.075 1 13 1Z" fill="${color}" stroke="#FFFFFF" stroke-width="1.6"/>
          <circle cx="13" cy="12" r="4.2" fill="#FFFFFF"/>
        </svg>
      </div>
    `,
    iconSize: [28, 34],
    iconAnchor: [14, 33],
    popupAnchor: [0, -30],
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function GeoValuerApp({
  onBackHome,
  initialFocusCoords,
  initialEditPin,
  onClearInitialEditPin,
  userEmail,
  onOpenAuth,
}: GeoValuerAppProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const sideScrollRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const osmLayerRef = useRef<L.TileLayer | null>(null);
  const satLayerRef = useRef<L.TileLayer | null>(null);
  const activeMarkerRef = useRef<L.Marker | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const savedLayerGroupRef = useRef<L.LayerGroup | null>(null);

  const [pins, setPins] = useState<ValuationPin[]>([]);
  const [baseLayer, setBaseLayer] = useState<'osm' | 'satellite'>('osm');
  const [activeCoords, setActiveCoords] = useState<{ lat: number; lng: number }>(
    () => initialFocusCoords ?? { lat: 15.8281, lng: 78.0373 }
  );
  const [radiusKm, setRadiusKm] = useState<1 | 2 | 5>(2);
  const [mapZoom, setMapZoom] = useState<number>(() => (initialFocusCoords ? 16 : 14));
  const [sideTab, setSideTab] = useState<'lookup' | 'form'>('lookup');

  // Parser & GPS state
  const [searchInput, setSearchInput] = useState('');
  const [locationSearchQuery, setLocationSearchQuery] = useState<string | null>(null);
  const [locationSearchResults, setLocationSearchResults] = useState<ValuationPin[] | null>(null);
  const [locating, setLocating] = useState(false);
  const [parseFeedback, setParseFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);

  // Form state
  const [clientName, setClientName] = useState('');
  const [bankBranch, setBankBranch] = useState('');
  const [location, setLocation] = useState('Kurnool, AP');
  const [siteValue, setSiteValue] = useState<string>('125000');
  const [valueUnit, setValueUnit] = useState<'cent' | 'sqft' | 'acre'>('cent');
  const [year, setYear] = useState<number>(2026);
  const [landType, setLandType] = useState<LandType>('Residential');
  const [surveyNumber, setSurveyNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [pinCategory, setPinCategory] = useState<PinCategory>('direct');
  const [customCategoryLabel, setCustomCategoryLabel] = useState('');
  const [customCategoryColor, setCustomCategoryColor] = useState('#0EA5E9');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [storeNotice, setStoreNotice] = useState<string | null>(null);
  const [missingScanFields, setMissingScanFields] = useState<string[]>([]);

  const computedRates = useMemo(() => {
    const num = Number(siteValue);
    if (!Number.isFinite(num) || num <= 0) {
      return { perCent: 0, perAcre: 0 };
    }
    if (valueUnit === 'cent') {
      return { perCent: Math.round(num), perAcre: Math.round(num * 100) };
    }
    if (valueUnit === 'sqft') {
      return { perCent: Math.round(num * 435.6), perAcre: Math.round(num * 43560) };
    }
    return { perCent: Math.round(num / 100), perAcre: Math.round(num) };
  }, [siteValue, valueUnit]);

  // Report scanner & preview state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [savingPin, setSavingPin] = useState(false);
  const [scanStatus, setScanStatus] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadedFileMeta, setUploadedFileMeta] = useState<UploadedFileMetadata | null>(null);
  const [previewReport, setPreviewReport] = useState<{ url: string; filename?: string } | null>(
    null
  );
  const [editingPinId, setEditingPinId] = useState<string | null>(null);

  const startEditingPin = (pin: ValuationPin) => {
    setEditingPinId(pin.id);
    setClientName(pin.clientName);
    setBankBranch(pin.valuerName);
    setLocation(pin.location);
    setValueUnit('cent');
    setSiteValue(String(pin.ratePerCent));
    setYear(pin.year);
    setLandType(pin.landType);
    setSurveyNumber(pin.surveyNumber);
    setNotes(pin.notes);
    setPinCategory(pin.category ?? 'direct');
    setCustomCategoryLabel(pin.customCategoryLabel ?? '');
    setCustomCategoryColor(pin.customCategoryColor ?? '#0EA5E9');
    setActiveCoords({ lat: pin.lat, lng: pin.lng });
    setSearchInput(`${pin.lat}, ${pin.lng}`);
    mapRef.current?.flyTo([pin.lat, pin.lng], 16, { duration: 0.85 });
    setSideTab('form');
  };

  const cancelEdit = () => {
    setEditingPinId(null);
    setClientName('');
    setBankBranch('');
    setLocation('Kurnool, AP');
    setValueUnit('cent');
    setSiteValue('125000');
    setYear(2026);
    setLandType('Residential');
    setSurveyNumber('');
    setNotes('');
    setPinCategory('direct');
    setCustomCategoryLabel('');
    setCustomCategoryColor('#0EA5E9');
    setUploadedFile(null);
    setUploadedFileMeta(null);
    setScanStatus(null);
    setSaveError(null);
  };

  // Load initial pins from repository
  useEffect(() => {
    valuationRepo.listPins().then((loaded) => {
      setPins(loaded);
      setStoreNotice(getStoreNotice());
    });
  }, [userEmail]);

  // Reset sidebar scroll when switching tabs
  useEffect(() => {
    if (sideScrollRef.current) {
      sideScrollRef.current.scrollTop = 0;
    }
  }, [sideTab]);

  // Respond if initialFocusCoords changes after mount
  useEffect(() => {
    if (!initialFocusCoords) return;
    setActiveCoords(initialFocusCoords);
    mapRef.current?.flyTo([initialFocusCoords.lat, initialFocusCoords.lng], 16, {
      duration: 0.85,
    });
  }, [initialFocusCoords]);

  // Enter edit mode immediately if opened from HistoryPage "Edit Pin"
  useEffect(() => {
    if (!initialEditPin) return;
    startEditingPin(initialEditPin);
    onClearInitialEditPin?.();
  }, [initialEditPin]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [activeCoords.lat, activeCoords.lng],
      zoom: initialFocusCoords ? 16 : 14,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });

    const sat = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri',
        maxZoom: 19,
      }
    );

    osm.addTo(map);

    const savedGroup = L.layerGroup().addTo(map);

    const activeIcon = L.divIcon({
      className: 'gv-active-pin',
      html: `<div style="width:20px;height:20px;border-radius:9999px;background:#ffffff;border:3px solid #6C3BFF;box-shadow:0 0 18px rgba(192,132,252,0.95);"></div>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });

    const activeMarker = L.marker([activeCoords.lat, activeCoords.lng], {
      icon: activeIcon,
      draggable: true,
    }).addTo(map);

    activeMarker.on('dragend', () => {
      const pos = activeMarker.getLatLng();
      setActiveCoords({ lat: Number(pos.lat.toFixed(6)), lng: Number(pos.lng.toFixed(6)) });
    });

    const circle = L.circle([activeCoords.lat, activeCoords.lng], {
      radius: radiusKm * 1000,
      color: '#C084FC',
      weight: 1.5,
      fillColor: '#6C3BFF',
      fillOpacity: 0.14,
    }).addTo(map);

    // Auto pin drop on map click & track zoom level for value labels
    map.on('click', (e: L.LeafletMouseEvent) => {
      setActiveCoords({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
    });

    map.on('zoomend', () => {
      setMapZoom(map.getZoom());
    });

    mapRef.current = map;
    osmLayerRef.current = osm;
    satLayerRef.current = sat;
    activeMarkerRef.current = activeMarker;
    radiusCircleRef.current = circle;
    savedLayerGroupRef.current = savedGroup;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Toggle OSM vs Esri Satellite
  useEffect(() => {
    const map = mapRef.current;
    const osm = osmLayerRef.current;
    const sat = satLayerRef.current;
    if (!map || !osm || !sat) return;

    if (baseLayer === 'osm') {
      if (map.hasLayer(sat)) map.removeLayer(sat);
      if (!map.hasLayer(osm)) osm.addTo(map);
    } else {
      if (map.hasLayer(osm)) map.removeLayer(osm);
      if (!map.hasLayer(sat)) sat.addTo(map);
    }
  }, [baseLayer]);

  // Sync active pin & radius circle
  useEffect(() => {
    if (activeMarkerRef.current) {
      activeMarkerRef.current.setLatLng([activeCoords.lat, activeCoords.lng]);
    }
    if (radiusCircleRef.current) {
      radiusCircleRef.current.setLatLng([activeCoords.lat, activeCoords.lng]);
      radiusCircleRef.current.setRadius(locationSearchResults !== null ? 0 : radiusKm * 1000);
    }
  }, [activeCoords, radiusKm, locationSearchResults]);

  // Render saved pins on map
  useEffect(() => {
    const group = savedLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    const pinsToRender = locationSearchResults ?? pins;
    const showZoomLabels = mapZoom >= 15;
    pinsToRender.forEach((pin) => {
      const color = getPinColor(pin);
      const labelText = showZoomLabels ? formatCompactINR(pin.ratePerCent) : null;
      const icon = createCategoryPinIcon(color, labelText);

      const marker = L.marker([pin.lat, pin.lng], { icon });
      const safeId = escapeHtml(pin.id);
      const safeClient = escapeHtml(pin.clientName);
      const safeSurvey = escapeHtml(pin.surveyNumber);
      const safeLandType = escapeHtml(pin.landType);
      const safeValuer = escapeHtml(pin.valuerName);
      const safeLocation = escapeHtml(pin.location);
      const safeNotes = pin.notes ? escapeHtml(pin.notes.slice(0, 120)) : '';

      marker.bindPopup(
        `<div style="min-width:215px;font-family:Inter,sans-serif;color:#03030A;">
          <div style="font-weight:700;font-size:12px;margin-bottom:2px;">${safeClient}</div>
          <div style="font-size:11px;color:#4B5563;margin-bottom:2px;">${safeSurvey} • ${safeLandType} (${pin.year})</div>
          <div style="font-size:11px;color:#4B5563;margin-bottom:2px;">${safeLocation}</div>
          <div style="font-size:11px;color:#6D28D9;margin-bottom:6px;">Valuer: ${safeValuer}</div>
          <div style="font-weight:600;font-size:12px;color:#4C1D95;">${formatINR(pin.ratePerCent)} / cent</div>
          <div style="font-size:11px;color:#6B7280;margin-bottom:6px;">${formatINR(pin.ratePerAcre)} / acre</div>
          ${safeNotes ? `<div style="font-size:10px;color:#6B7280;margin-bottom:8px;line-height:1.35;">${safeNotes}</div>` : ''}
          <button type="button" data-edit-pin-id="${safeId}" style="width:100%;padding:5px 10px;border-radius:9999px;border:1px solid #6C3BFF;background:#F5F3FF;color:#4C1D95;font-size:11px;font-weight:600;cursor:pointer;">Edit Pin</button>
        </div>`
      );
      marker.on('popupopen', () => {
        const popupEl = marker.getPopup()?.getElement();
        const editBtn = popupEl?.querySelector(`[data-edit-pin-id="${pin.id}"]`);
        if (editBtn) {
          editBtn.addEventListener('click', () => {
            marker.closePopup();
            startEditingPin(pin);
          });
        }
      });
      marker.addTo(group);
    });
  }, [pins, locationSearchResults, mapZoom]);

  // Nearby pins filtered by Today's Lookup radius (or bypassed during location name search)
  const nearbyPins = useMemo(() => {
    if (locationSearchResults !== null) {
      return locationSearchResults.map((pin) => ({
        pin,
        distanceKm: haversineDistanceKm(activeCoords.lat, activeCoords.lng, pin.lat, pin.lng),
      }));
    }
    return pins
      .map((pin) => ({
        pin,
        distanceKm: haversineDistanceKm(activeCoords.lat, activeCoords.lng, pin.lat, pin.lng),
      }))
      .filter((item) => item.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [pins, activeCoords, radiusKm, locationSearchResults]);

  // Summary metrics for Today's Lookup
  const summary = useMemo(() => {
    if (nearbyPins.length === 0) {
      return { count: 0, min: 0, max: 0, avg: 0 };
    }
    const rates = nearbyPins.map((item) => item.pin.ratePerCent);
    const sum = rates.reduce((acc, val) => acc + val, 0);
    return {
      count: rates.length,
      min: Math.min(...rates),
      max: Math.max(...rates),
      avg: Math.round(sum / rates.length),
    };
  }, [nearbyPins]);

  const wordCount = useMemo(() => {
    return notes.trim() ? notes.trim().split(/\s+/).length : 0;
  }, [notes]);

  const clearLocationSearch = () => {
    setSearchInput('');
    setLocationSearchQuery(null);
    setLocationSearchResults(null);
    setParseFeedback(null);
    mapRef.current?.flyTo([activeCoords.lat, activeCoords.lng], 14, { duration: 0.7 });
  };

  const handleParseLocation = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (!trimmed) {
      clearLocationSearch();
      return;
    }

    const parsed = parseLocationInput(trimmed);
    if (parsed) {
      setLocationSearchQuery(null);
      setLocationSearchResults(null);
      setActiveCoords({ lat: parsed.lat, lng: parsed.lng });
      mapRef.current?.flyTo([parsed.lat, parsed.lng], 15, { duration: 0.9 });
      setParseFeedback({
        type: 'ok',
        msg: `Pinned ${parsed.lat.toFixed(4)}, ${parsed.lng.toFixed(4)} (${parsed.source})`,
      });
      setTimeout(() => setParseFeedback(null), 3000);
      return;
    }

    // Text location query: match saved location field & bypass radius filter
    const matches = await valuationRepo.searchPinsByLocation(trimmed);
    setLocationSearchQuery(trimmed);
    setLocationSearchResults(matches);
    setSideTab('lookup');

    if (matches.length > 0 && mapRef.current) {
      const bounds = L.latLngBounds(matches.map((p) => [p.lat, p.lng] as [number, number]));
      mapRef.current.fitBounds(bounds, { padding: [48, 48], maxZoom: 16 });
      setParseFeedback({
        type: 'ok',
        msg: `Found ${matches.length} ${matches.length === 1 ? 'pin' : 'pins'} matching "${trimmed}"`,
      });
    } else {
      setParseFeedback({
        type: 'err',
        msg: `No saved pins found for location "${trimmed}".`,
      });
    }
  };

  const handleUseLiveLocation = () => {
    if (!navigator.geolocation) {
      setParseFeedback({
        type: 'err',
        msg: 'Geolocation is not supported by your browser.',
      });
      return;
    }

    setLocating(true);
    setParseFeedback(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setLocating(false);
        setActiveCoords({ lat, lng });
        setSearchInput(`${lat}, ${lng}`);
        mapRef.current?.flyTo([lat, lng], 16, { duration: 0.9 });
        setParseFeedback({
          type: 'ok',
          msg: `GPS locked: ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        });
        setTimeout(() => setParseFeedback(null), 3200);
      },
      (err) => {
        setLocating(false);
        let msg = 'Unable to fetch GPS location.';
        if (err.code === err.PERMISSION_DENIED) {
          msg = 'Location permission denied. Enable GPS access in browser settings.';
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          msg = 'GPS position unavailable. Check device location services.';
        } else if (err.code === err.TIMEOUT) {
          msg = 'GPS request timed out. Try again in an open area.';
        }
        setParseFeedback({ type: 'err', msg });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSavePin = async (e: FormEvent) => {
    e.preventDefault();
    setSaveError(null);

    if (!clientName.trim()) {
      setSaveError('Please enter the Applicant Name.');
      return;
    }
    if (!location.trim()) {
      setSaveError('Please enter the Location (area / colony name).');
      return;
    }
    if (computedRates.perCent <= 0) {
      setSaveError('Please enter a valid Site Value greater than 0.');
      return;
    }

    const centVal = computedRates.perCent;
    const acreVal = computedRates.perAcre;
    const bankVal = bankBranch.trim() || 'Independent Valuation';

    setSavingPin(true);
    try {
      let reportUrl: string | undefined;
      let reportFilename: string | undefined;

      if (uploadedFile) {
        setScanStatus('Uploading report...');
        const uploaded = await valuationRepo.uploadReportFile(uploadedFile);
        if (uploaded) {
          reportUrl = uploaded.reportUrl;
          reportFilename = uploaded.reportFilename;
        }
      }

      if (editingPinId) {
        const updated = await valuationRepo.updatePin(editingPinId, {
          lat: activeCoords.lat,
          lng: activeCoords.lng,
          clientName: clientName.trim(),
          valuerName: bankVal,
          location: location.trim(),
          ratePerCent: centVal,
          ratePerAcre: acreVal,
          year,
          landType,
          surveyNumber: surveyNumber.trim() || 'N/A',
          notes: notes.trim(),
          category: pinCategory,
          customCategoryLabel:
            pinCategory === 'custom' ? customCategoryLabel.trim() || 'Custom' : undefined,
          customCategoryColor: pinCategory === 'custom' ? customCategoryColor : undefined,
          ...(reportUrl ? { reportUrl, reportFilename } : {}),
        });

        setPins((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        setEditingPinId(null);
      } else {
        const created = await valuationRepo.createPin({
          lat: activeCoords.lat,
          lng: activeCoords.lng,
          clientName: clientName.trim(),
          valuerName: bankVal,
          location: location.trim(),
          ratePerCent: centVal,
          ratePerAcre: acreVal,
          year,
          landType,
          surveyNumber: surveyNumber.trim() || 'N/A',
          notes: notes.trim(),
          category: pinCategory,
          customCategoryLabel:
            pinCategory === 'custom' ? customCategoryLabel.trim() || 'Custom' : undefined,
          customCategoryColor: pinCategory === 'custom' ? customCategoryColor : undefined,
          reportUrl,
          reportFilename,
        });

        setPins((prev) => [created, ...prev]);
      }

      setStoreNotice(getStoreNotice());
      setClientName('');
      setBankBranch('');
      setSurveyNumber('');
      setNotes('');
      setUploadedFile(null);
      setUploadedFileMeta(null);
      setScanStatus('Pinned!');
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        setScanStatus(null);
      }, 2600);
      setSideTab('lookup');
    } catch (err) {
      console.error('Save valuation pin failed:', err);
      setSaveError(
        err instanceof Error ? err.message : 'Unable to save pin. Please try again.'
      );
    } finally {
      setSavingPin(false);
    }
  };

  const handleReportFile = async (file: File) => {
    setScanError(null);
    setScanning(true);
    setScanStatus('Reading document...');
    setUploadedFile(file);
    setUploadedFileMeta({
      name: file.name,
      size: file.size,
      type: file.type || 'application/octet-stream',
    });

    try {
      const extracted = await scanValuationReport(file, (status) => {
        setScanStatus(status);
      });

      const missing: string[] = [];

      if (extracted.clientName) setClientName(extracted.clientName);
      else missing.push('clientName');

      if (extracted.bankBranch) setBankBranch(extracted.bankBranch);
      else if (extracted.valuerName) setBankBranch(extracted.valuerName);
      else missing.push('bankBranch');

      if (extracted.location) setLocation(extracted.location);
      else missing.push('location');

      if (extracted.surveyNumber) setSurveyNumber(extracted.surveyNumber);
      else missing.push('surveyNumber');

      if (extracted.year) setYear(extracted.year);
      if (extracted.landType) setLandType(extracted.landType);

      if (extracted.siteValue !== undefined && extracted.valueUnit) {
        setValueUnit(extracted.valueUnit);
        setSiteValue(String(extracted.siteValue));
      } else {
        missing.push('siteValue');
      }

      setMissingScanFields(missing);

      if (extracted.lat !== undefined && extracted.lng !== undefined) {
        const nextCoords = { lat: extracted.lat, lng: extracted.lng };
        setActiveCoords(nextCoords);
        setSearchInput(`${extracted.lat}, ${extracted.lng}`);
        mapRef.current?.flyTo([extracted.lat, extracted.lng], 16, { duration: 0.9 });
        setScanStatus('Fields extracted & map pinned — review and Save');
      } else {
        setScanStatus('Fields extracted — drop pin on map & Save');
      }
    } catch {
      setScanError('Could not read file. Please verify it is a valid PDF or PNG/JPG/WEBP image.');
      setScanStatus(null);
    } finally {
      setScanning(false);
    }
  };

  const handleDeletePin = async (id: string) => {
    await valuationRepo.deletePin(id);
    setPins((prev) => prev.filter((p) => p.id !== id));
  };

  const focusPin = (pin: ValuationPin) => {
    mapRef.current?.flyTo([pin.lat, pin.lng], 16, { duration: 0.8 });
  };

  return (
    <div className="flex h-screen flex-col bg-[#03030A] text-white overflow-hidden">
      {/* Top Workspace Bar */}
      <header className="z-20 flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 bg-[#050514]/90 px-4 py-2.5 backdrop-blur-xl lg:px-5">
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-xs whitespace-nowrap text-white/80 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </button>
          <span className="hidden font-display text-sm font-bold tracking-[0.2em] text-white xl:inline">
            GEOVALUER
          </span>
        </div>

        {/* Coordinate / Google Maps Link Parser + Live GPS */}
        <form
          onSubmit={handleParseLocation}
          className="flex min-w-0 flex-1 max-w-xl items-center gap-2"
        >
          <div className="relative min-w-0 flex-1">
            <Compass className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#C084FC]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search location, coordinates, or Google Maps link..."
              className="w-full rounded-full border border-white/15 bg-white/[0.04] py-2 pr-8 pl-9 text-xs text-white placeholder-white/40 outline-none transition-colors focus:border-[#C084FC]/60"
            />
            {(searchInput || locationSearchQuery) && (
              <button
                type="button"
                onClick={clearLocationSearch}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-white/45 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="btn-primary-pill shrink-0 px-3 py-2 text-xs whitespace-nowrap cursor-pointer"
          >
            Search / Pin
          </button>
          <button
            type="button"
            onClick={handleUseLiveLocation}
            disabled={locating}
            className="btn-ghost-pill inline-flex shrink-0 items-center gap-1.5 px-2.5 py-2 text-xs whitespace-nowrap text-white/85 disabled:opacity-60 cursor-pointer"
          >
            <LocateFixed className={`h-3.5 w-3.5 text-[#C084FC] ${locating ? 'animate-spin' : ''}`} />
            <span className="hidden xl:inline">{locating ? 'Locating...' : 'Use Live Location'}</span>
            <span className="hidden sm:inline xl:hidden">{locating ? 'Locating...' : 'Live GPS'}</span>
          </button>
        </form>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Layer Toggle */}
          <div className="flex shrink-0 items-center rounded-full border border-white/15 bg-white/[0.03] p-0.5">
            <button
              type="button"
              onClick={() => setBaseLayer('osm')}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-all cursor-pointer ${
                baseLayer === 'osm' ? 'bg-white text-[#03030A]' : 'text-white/70 hover:text-white'
              }`}
            >
              <Layers className="h-3 w-3" />
              OSM
            </button>
            <button
              type="button"
              onClick={() => setBaseLayer('satellite')}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-all cursor-pointer ${
                baseLayer === 'satellite'
                  ? 'bg-white text-[#03030A]'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              Satellite
            </button>
          </div>

          <button
            type="button"
            onClick={() => exportPinsToCsv(pins)}
            className="btn-ghost-pill inline-flex shrink-0 items-center gap-1.5 px-2.5 py-1.5 text-xs whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#C084FC]" />
            CSV
          </button>

          {userEmail ? (
            <span
              title={userEmail}
              className="max-w-[130px] truncate rounded-full border border-[#C084FC]/35 bg-[#6C3BFF]/15 px-2.5 py-1 text-[11px] text-[#C084FC]"
            >
              {userEmail}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="shrink-0 text-xs font-medium whitespace-nowrap text-white/75 hover:text-white cursor-pointer"
            >
              Login
            </button>
          )}
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="relative flex flex-1 min-h-0 flex-col overflow-hidden lg:flex-row">
        {/* Map Canvas (isolated z-0 traps Leaflet's internal z-400..1000 panes below modals) */}
        <div className="relative isolate z-0 h-[42vh] min-h-[240px] shrink-0 overflow-hidden lg:h-auto lg:flex-1">
          <div ref={mapContainerRef} className="h-full w-full" />

          {/* Floating Coordinates & Parse Feedback Pill */}
          <div className="pointer-events-none absolute top-4 left-4 z-[450] flex flex-col gap-2">
            <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#03030A]/85 px-3.5 py-1.5 text-[11px] text-white/90 backdrop-blur-xl shadow-lg">
              <MapPin className="h-3.5 w-3.5 text-[#C084FC]" />
              <span className="font-mono">
                {activeCoords.lat.toFixed(5)}, {activeCoords.lng.toFixed(5)}
              </span>
              <span className="text-white/40">• Click map to drop pin</span>
            </div>

            {parseFeedback && (
              <div
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] backdrop-blur-xl ${
                  parseFeedback.type === 'ok'
                    ? 'border-[#C084FC]/40 bg-[#0A0A1A]/90 text-[#C084FC]'
                    : 'border-red-400/40 bg-red-950/90 text-red-200'
                }`}
              >
                {parseFeedback.type === 'ok' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5" />
                )}
                {parseFeedback.msg}
              </div>
            )}
          </div>
        </div>

        {/* Right Control Panel */}
        <aside className="flex min-h-0 w-full flex-1 flex-col overflow-hidden border-t border-white/10 bg-[#050514] lg:w-[440px] lg:flex-none lg:border-t-0 lg:border-l">
          {/* Panel Mode Tabs */}
          <div className="flex items-center gap-2 border-b border-white/10 p-3">
            <button
              type="button"
              onClick={() => setSideTab('lookup')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-full py-2 text-xs font-medium transition-all cursor-pointer ${
                sideTab === 'lookup'
                  ? 'bg-white text-[#03030A]'
                  : 'border border-white/12 bg-white/[0.03] text-white/70 hover:text-white'
              }`}
            >
              <Radar className="h-3.5 w-3.5" />
              Today&apos;s Lookup ({nearbyPins.length})
            </button>
            <button
              type="button"
              onClick={() => setSideTab('form')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-full py-2 text-xs font-medium transition-all cursor-pointer ${
                sideTab === 'form'
                  ? 'bg-white text-[#03030A]'
                  : 'border border-white/12 bg-white/[0.03] text-white/70 hover:text-white'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              Save Valuation Pin
            </button>
          </div>

          <div ref={sideScrollRef} className="flex-1 overflow-y-auto p-4">
            {storeNotice && (
              <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-950/40 px-3 py-2 text-[11px] text-amber-200">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>{storeNotice}</span>
              </div>
            )}
            {sideTab === 'lookup' ? (
              <div className="space-y-4">
                {/* Radius Filter Pills or Active Location Search Banner */}
                {locationSearchQuery !== null ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#C084FC]/35 bg-[#6C3BFF]/15 px-3.5 py-2 text-xs">
                    <span className="truncate text-[#E9D5FF]">
                      Location: <strong className="text-white">{locationSearchQuery}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={clearLocationSearch}
                      className="shrink-0 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-medium text-white hover:bg-white/20 cursor-pointer"
                    >
                      Clear Search
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-white/70">Search Radius</span>
                    <div className="flex gap-1.5">
                      {RADIUS_OPTIONS.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRadiusKm(r)}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                            radiusKm === r
                              ? 'bg-[#6C3BFF] text-white shadow-[0_0_16px_rgba(108,59,255,0.6)]'
                              : 'border border-white/15 bg-white/[0.03] text-white/65 hover:text-white'
                          }`}
                        >
                          {r} km
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Summary Card */}
                <div className="rounded-2xl border border-white/12 bg-[#0A0A1A]/80 p-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <span className="font-display text-xs font-semibold tracking-wider text-[#C084FC] uppercase">
                      {locationSearchQuery !== null
                        ? 'Location Match Summary'
                        : `Radius Summary (${radiusKm} km)`}
                    </span>
                    <span className="font-mono text-xs text-white/70">
                      {summary.count} {summary.count === 1 ? 'pin' : 'pins'}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5">
                      <p className="text-[10px] text-white/45">Lowest / Cent</p>
                      <p className="mt-1 font-display text-xs font-semibold text-white">
                        {summary.count ? formatINR(summary.min) : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5">
                      <p className="text-[10px] text-white/45">Highest / Cent</p>
                      <p className="mt-1 font-display text-xs font-semibold text-white">
                        {summary.count ? formatINR(summary.max) : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#6C3BFF]/35 bg-[#6C3BFF]/10 p-2.5">
                      <p className="text-[10px] text-[#C084FC]">Average / Cent</p>
                      <p className="mt-1 font-display text-xs font-semibold text-white">
                        {summary.count ? formatINR(summary.avg) : '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Nearby Pins List */}
                <div className="space-y-2.5">
                  {nearbyPins.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-xs text-white/50">
                      No past valuation pins within {radiusKm} km. Try expanding to 5 km or save a
                      new pin.
                    </div>
                  ) : (
                    nearbyPins.map(({ pin, distanceKm }) => (
                      <div
                        key={pin.id}
                        onClick={() => focusPin(pin)}
                        className="group cursor-pointer rounded-2xl border border-white/10 bg-[#0A0A1A]/65 p-3.5 transition-all hover:border-[#C084FC]/45"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-white">{pin.clientName}</p>
                            <p className="mt-0.5 text-[11px] text-white/55">
                              {pin.surveyNumber} • {pin.location}
                            </p>
                            <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-[#C084FC]">
                              <UserCheck className="h-3 w-3" />
                              {pin.valuerName}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-[#C084FC]">
                              {distanceKm.toFixed(2)} km
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeletePin(pin.id);
                              }}
                              aria-label="Delete pin"
                              className="text-white/30 transition-colors hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-2 text-[11px]">
                          <span className="font-medium text-white/90">
                            {formatINR(pin.ratePerCent)} / cent{' '}
                            <span className="text-white/45">
                              ({formatINR(pin.ratePerAcre)} / acre)
                            </span>
                          </span>
                          <span className="text-white/50">
                            {pin.landType} • {pin.year}
                          </span>
                        </div>

                        {pin.notes && (
                          <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-white/50">
                            {pin.notes}
                          </p>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          {pin.reportUrl && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewReport({
                                  url: pin.reportUrl!,
                                  filename: pin.reportFilename,
                                });
                              }}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#C084FC]/35 bg-[#6C3BFF]/15 px-3 py-1 text-[10px] font-medium text-[#C084FC] transition-colors hover:bg-[#6C3BFF]/30 cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              Preview Report
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              startEditingPin(pin);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 text-[10px] font-medium text-white/85 transition-colors hover:border-[#C084FC]/50 hover:text-white cursor-pointer"
                          >
                            <Pencil className="h-3 w-3 text-[#C084FC]" />
                            Edit Pin
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Scan Previous Report Dropzone */}
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dropped = e.dataTransfer.files?.[0];
                    if (dropped && !scanning) handleReportFile(dropped);
                  }}
                  className="rounded-2xl border border-dashed border-[#C084FC]/35 bg-[#0A0A1A]/75 p-3.5 transition-colors hover:border-[#C084FC]/65"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const selected = e.target.files?.[0];
                      if (selected) handleReportFile(selected);
                      e.target.value = '';
                    }}
                  />

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#6C3BFF]/40 bg-[#6C3BFF]/15 text-[#C084FC]">
                        <Upload className={`h-4 w-4 ${scanning ? 'animate-pulse' : ''}`} />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-white">Scan Previous Report</p>
                        <p className="text-[10px] text-white/50">
                          PDF or PNG/JPG/WEBP • 100% client-side OCR
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={scanning}
                      onClick={() => fileInputRef.current?.click()}
                      className="btn-ghost-pill shrink-0 px-3 py-1.5 text-[11px] text-white/90 disabled:opacity-50 cursor-pointer"
                    >
                      {scanning ? 'Scanning...' : 'Upload'}
                    </button>
                  </div>

                  {uploadedFileMeta && (
                    <div className="mt-2.5 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] text-white/75">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <FileText className="h-3 w-3 shrink-0 text-[#C084FC]" />
                        <span className="truncate">{uploadedFileMeta.name}</span>
                        <span className="text-white/40">
                          ({Math.max(1, Math.round(uploadedFileMeta.size / 1024))} KB)
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedFile(null);
                          setUploadedFileMeta(null);
                          setScanStatus(null);
                          setScanError(null);
                        }}
                        aria-label="Clear uploaded file"
                        className="ml-2 text-white/45 hover:text-white cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}

                  {scanStatus && (
                    <p className="mt-2 text-[11px] font-medium text-[#C084FC]">{scanStatus}</p>
                  )}
                  {scanError && (
                    <p className="mt-2 text-[11px] text-red-300">{scanError}</p>
                  )}
                </div>

                <form onSubmit={handleSavePin} noValidate className="space-y-3.5">
                {saveError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-red-400/45 bg-red-950/70 px-3.5 py-2.5 text-xs text-red-200"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                    <span>{saveError}</span>
                  </div>
                )}

                {saveSuccess && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#C084FC]/40 bg-[#6C3BFF]/15 px-3.5 py-2.5 text-xs text-white">
                    <CheckCircle2 className="h-4 w-4 text-[#C084FC]" />
                    Pin saved!
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2.5 text-[11px] text-white/65">
                  <span>
                    Active Pin Coordinates:{' '}
                    <span className="font-mono text-[#C084FC]">
                      {activeCoords.lat.toFixed(5)}, {activeCoords.lng.toFixed(5)}
                    </span>
                  </span>
                  {editingPinId && (
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="rounded-full border border-[#C084FC]/40 bg-[#6C3BFF]/20 px-2.5 py-0.5 text-[10px] font-medium text-[#C084FC] hover:text-white cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                {editingPinId && (
                  <div className="rounded-xl border border-[#C084FC]/35 bg-[#6C3BFF]/15 px-3.5 py-2 text-[11px] text-[#E9D5FF]">
                    Editing saved pin — drag the map marker, click the map, or use GPS to move
                    it, then click <strong>Update Pin</strong>.
                  </div>
                )}

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] text-white/60">Applicant Name</label>
                    {missingScanFields.includes('clientName') && (
                      <span className="text-[10px] font-medium text-amber-300">Review</span>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => {
                      setClientName(e.target.value);
                      setMissingScanFields((prev) => prev.filter((f) => f !== 'clientName'));
                    }}
                    placeholder="e.g. Mr. K. Srinivas Reddy"
                    className={`w-full rounded-xl border bg-white/[0.04] px-3.5 py-2.5 text-xs text-white placeholder-white/35 outline-none focus:border-[#C084FC]/60 ${
                      missingScanFields.includes('clientName')
                        ? 'border-amber-400/70'
                        : 'border-white/15'
                    }`}
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] text-white/60">
                      Bank Name <span className="text-white/35">(optional Branch)</span>
                    </label>
                    {missingScanFields.includes('bankBranch') && (
                      <span className="text-[10px] font-medium text-amber-300">Review</span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={bankBranch}
                    onChange={(e) => {
                      setBankBranch(e.target.value);
                      setMissingScanFields((prev) => prev.filter((f) => f !== 'bankBranch'));
                    }}
                    placeholder="e.g. SBI — Kurnool Main Branch"
                    className={`w-full rounded-xl border bg-white/[0.04] px-3.5 py-2.5 text-xs text-white placeholder-white/35 outline-none focus:border-[#C084FC]/60 ${
                      missingScanFields.includes('bankBranch')
                        ? 'border-amber-400/70'
                        : 'border-white/15'
                    }`}
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] text-white/60">
                      Location <span className="text-white/35">(area / colony name)</span>
                    </label>
                    {missingScanFields.includes('location') && (
                      <span className="text-[10px] font-medium text-amber-300">Review</span>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => {
                      setLocation(e.target.value);
                      setMissingScanFields((prev) => prev.filter((f) => f !== 'location'));
                    }}
                    placeholder="e.g. Bellary Road, Kurnool, AP"
                    className={`w-full rounded-xl border bg-white/[0.04] px-3.5 py-2.5 text-xs text-white placeholder-white/35 outline-none focus:border-[#C084FC]/60 ${
                      missingScanFields.includes('location')
                        ? 'border-amber-400/70'
                        : 'border-white/15'
                    }`}
                  />
                </div>

                {/* Site Value with Unit Support (per cent, per sq ft, per acre) */}
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] text-white/60">Site Value (₹)</label>
                    {missingScanFields.includes('siteValue') && (
                      <span className="text-[10px] font-medium text-amber-300">
                        PMR not found — Review
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    <input
                      type="number"
                      min={1}
                      required
                      value={siteValue}
                      onChange={(e) => {
                        setSiteValue(e.target.value);
                        setMissingScanFields((prev) => prev.filter((f) => f !== 'siteValue'));
                      }}
                      placeholder="125000"
                      className={`col-span-3 rounded-xl border bg-white/[0.04] px-3.5 py-2.5 font-mono text-xs text-white outline-none focus:border-[#C084FC]/60 ${
                        missingScanFields.includes('siteValue')
                          ? 'border-amber-400/70'
                          : 'border-white/15'
                      }`}
                    />
                    <select
                      value={valueUnit}
                      onChange={(e) =>
                        setValueUnit(e.target.value as 'cent' | 'sqft' | 'acre')
                      }
                      aria-label="Site value unit"
                      className="col-span-2 rounded-xl border border-white/15 bg-[#0A0A1A] px-2.5 py-2.5 text-xs text-white outline-none focus:border-[#C084FC]/60"
                    >
                      <option value="cent">per cent</option>
                      <option value="sqft">per sq ft</option>
                      <option value="acre">per acre</option>
                    </select>
                  </div>
                  {computedRates.perCent > 0 && (
                    <p className="mt-1.5 font-mono text-[10px] text-[#C084FC]">
                      {formatINR(computedRates.perCent)} / cent • {formatINR(computedRates.perAcre)}{' '}
                      / acre
                    </p>
                  )}
                </div>

                {/* Pin Category Selector */}
                <div>
                  <label className="mb-1.5 block text-[11px] text-white/60">Pin Category</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['direct', 'enquiry', 'custom'] as PinCategory[]).map((cat) => {
                      const active = pinCategory === cat;
                      const meta = CATEGORY_META[cat];
                      const dotColor = cat === 'custom' ? customCategoryColor : meta.color;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setPinCategory(cat)}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[10px] font-medium transition-all cursor-pointer ${
                            active
                              ? 'border-white/50 bg-white/10 text-white'
                              : 'border-white/12 bg-white/[0.02] text-white/65 hover:text-white'
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: dotColor }}
                          />
                          <span className="truncate">{meta.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {pinCategory === 'custom' && (
                    <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.02] p-2.5">
                      <input
                        type="text"
                        value={customCategoryLabel}
                        onChange={(e) => setCustomCategoryLabel(e.target.value)}
                        placeholder="Custom label (e.g. Corner Plot)"
                        className="min-w-0 flex-1 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-[11px] text-white placeholder-white/35 outline-none focus:border-white/40"
                      />
                      <div className="flex items-center gap-1">
                        {CUSTOM_COLOR_SWATCHES.map((swatch) => (
                          <button
                            key={swatch}
                            type="button"
                            onClick={() => setCustomCategoryColor(swatch)}
                            aria-label={`Select color ${swatch}`}
                            className={`h-5 w-5 rounded-full border transition-transform cursor-pointer ${
                              customCategoryColor === swatch
                                ? 'scale-110 border-white'
                                : 'border-white/20'
                            }`}
                            style={{ backgroundColor: swatch }}
                          />
                        ))}
                        <input
                          type="color"
                          value={customCategoryColor}
                          onChange={(e) => setCustomCategoryColor(e.target.value)}
                          aria-label="Custom pin color"
                          className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-white/60">Year</label>
                    <input
                      type="number"
                      min={2020}
                      max={2035}
                      required
                      value={year}
                      onChange={(e) => setYear(Number(e.target.value))}
                      className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 font-mono text-xs text-white outline-none focus:border-[#C084FC]/60"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-white/60">Land Type</label>
                    <select
                      value={landType}
                      onChange={(e) => setLandType(e.target.value as LandType)}
                      className="w-full rounded-xl border border-white/15 bg-[#0A0A1A] px-3 py-2.5 text-xs text-white outline-none focus:border-[#C084FC]/60"
                    >
                      {LAND_TYPES.map((lt) => (
                        <option key={lt} value={lt}>
                          {lt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-white/60">Survey Number</label>
                  <input
                    type="text"
                    required
                    value={surveyNumber}
                    onChange={(e) => setSurveyNumber(e.target.value)}
                    placeholder="e.g. Sy. 408/2B"
                    className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-xs text-white placeholder-white/35 outline-none focus:border-[#C084FC]/60"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <label className="text-white/60">Site Notes (~100 words)</label>
                    <span className="font-mono text-white/40">{wordCount} words</span>
                  </div>
                  <textarea
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Road frontage, boundaries, water/power access, title observations..."
                    className="w-full resize-none rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-xs leading-relaxed text-white placeholder-white/35 outline-none focus:border-[#C084FC]/60"
                  />
                </div>

                <div className="flex gap-2.5">
                  {editingPinId && (
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="btn-ghost-pill px-4 py-3 text-xs font-medium text-white/85 cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={savingPin}
                    className="btn-primary-pill flex flex-1 items-center justify-center gap-2 py-3 text-xs font-medium disabled:opacity-60 cursor-pointer"
                  >
                    {savingPin ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        {editingPinId ? 'Updating Pin...' : 'Saving Pin...'}
                      </>
                    ) : editingPinId ? (
                      'Update Pin'
                    ) : (
                      'Save Valuation Pin'
                    )}
                  </button>
                </div>

              </form>
              </div>
            )}
          </div>
        </aside>
      </div>

      <ReportPreviewModal report={previewReport} onClose={() => setPreviewReport(null)} />
    </div>
  );
}

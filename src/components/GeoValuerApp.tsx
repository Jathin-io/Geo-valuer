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
  Pencil,
  Upload,
  X,
} from 'lucide-react';
import {
  LandType,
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
  const [sideTab, setSideTab] = useState<'lookup' | 'form'>('lookup');

  // Parser & GPS state
  const [searchInput, setSearchInput] = useState('');
  const [locating, setLocating] = useState(false);
  const [parseFeedback, setParseFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);

  // Form state
  const [clientName, setClientName] = useState('');
  const [valuerName, setValuerName] = useState('');
  const [location, setLocation] = useState('Kurnool, AP');
  const [ratePerCent, setRatePerCent] = useState<string>('125000');
  const [ratePerAcre, setRatePerAcre] = useState<string>('12500000');
  const [year, setYear] = useState<number>(2026);
  const [landType, setLandType] = useState<LandType>('Residential');
  const [surveyNumber, setSurveyNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [storeNotice, setStoreNotice] = useState<string | null>(null);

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
    setValuerName(pin.valuerName);
    setLocation(pin.location);
    setRatePerCent(String(pin.ratePerCent));
    setRatePerAcre(String(pin.ratePerAcre));
    setYear(pin.year);
    setLandType(pin.landType);
    setSurveyNumber(pin.surveyNumber);
    setNotes(pin.notes);
    setActiveCoords({ lat: pin.lat, lng: pin.lng });
    setSearchInput(`${pin.lat}, ${pin.lng}`);
    mapRef.current?.flyTo([pin.lat, pin.lng], 16, { duration: 0.85 });
    setSideTab('form');
  };

  const cancelEdit = () => {
    setEditingPinId(null);
    setClientName('');
    setValuerName('');
    setLocation('Kurnool, AP');
    setRatePerCent('125000');
    setRatePerAcre('12500000');
    setYear(2026);
    setLandType('Residential');
    setSurveyNumber('');
    setNotes('');
    setUploadedFile(null);
    setUploadedFileMeta(null);
    setScanStatus(null);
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

    // Auto pin drop on map click
    map.on('click', (e: L.LeafletMouseEvent) => {
      setActiveCoords({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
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
      radiusCircleRef.current.setRadius(radiusKm * 1000);
    }
  }, [activeCoords, radiusKm]);

  // Render saved pins on map
  useEffect(() => {
    const group = savedLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    pins.forEach((pin) => {
      const icon = L.divIcon({
        className: 'gv-saved-pin',
        html: `<div style="width:14px;height:14px;border-radius:9999px;background:#6C3BFF;border:2px solid #C084FC;box-shadow:0 0 12px rgba(108,59,255,0.85);"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });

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
  }, [pins]);

  // Nearby pins filtered by Today's Lookup radius
  const nearbyPins = useMemo(() => {
    return pins
      .map((pin) => ({
        pin,
        distanceKm: haversineDistanceKm(activeCoords.lat, activeCoords.lng, pin.lat, pin.lng),
      }))
      .filter((item) => item.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [pins, activeCoords, radiusKm]);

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

  // Automatic Per Cent <-> Per Acre conversion (1 Acre = 100 Cents)
  const handleRatePerCentChange = (val: string) => {
    setRatePerCent(val);
    const num = Number(val);
    if (val === '' || Number.isNaN(num)) {
      setRatePerAcre('');
    } else {
      setRatePerAcre(String(Math.round(num * 100)));
    }
  };

  const handleRatePerAcreChange = (val: string) => {
    setRatePerAcre(val);
    const num = Number(val);
    if (val === '' || Number.isNaN(num)) {
      setRatePerCent('');
    } else {
      setRatePerCent(String(Math.round(num / 100)));
    }
  };

  const handleParseLocation = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseLocationInput(searchInput);
    if (!parsed) {
      setParseFeedback({
        type: 'err',
        msg: 'Paste "lat, lng" (e.g. 15.8281, 78.0373) or a Google Maps URL.',
      });
      return;
    }
    setActiveCoords({ lat: parsed.lat, lng: parsed.lng });
    mapRef.current?.flyTo([parsed.lat, parsed.lng], 15, { duration: 0.9 });
    setParseFeedback({
      type: 'ok',
      msg: `Pinned ${parsed.lat.toFixed(4)}, ${parsed.lng.toFixed(4)} (${parsed.source})`,
    });
    setTimeout(() => setParseFeedback(null), 3000);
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
    const centVal = Number(ratePerCent) || 0;
    const acreVal = Number(ratePerAcre) || centVal * 100;
    if (!clientName.trim() || !valuerName.trim() || !location.trim() || centVal <= 0) return;

    setSavingPin(true);
    setSaveError(null);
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
          valuerName: valuerName.trim(),
          location: location.trim(),
          ratePerCent: centVal,
          ratePerAcre: acreVal,
          year,
          landType,
          surveyNumber: surveyNumber.trim() || 'N/A',
          notes: notes.trim(),
          ...(reportUrl ? { reportUrl, reportFilename } : {}),
        });

        setPins((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        setEditingPinId(null);
      } else {
        const created = await valuationRepo.createPin({
          lat: activeCoords.lat,
          lng: activeCoords.lng,
          clientName: clientName.trim(),
          valuerName: valuerName.trim(),
          location: location.trim(),
          ratePerCent: centVal,
          ratePerAcre: acreVal,
          year,
          landType,
          surveyNumber: surveyNumber.trim() || 'N/A',
          notes: notes.trim(),
          reportUrl,
          reportFilename,
        });

        setPins((prev) => [created, ...prev]);
      }

      setStoreNotice(getStoreNotice());
      setClientName('');
      setValuerName('');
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

      if (extracted.clientName) setClientName(extracted.clientName);
      if (extracted.valuerName) setValuerName(extracted.valuerName);
      if (extracted.location) setLocation(extracted.location);
      if (extracted.surveyNumber) setSurveyNumber(extracted.surveyNumber);
      if (extracted.year) setYear(extracted.year);
      if (extracted.landType) setLandType(extracted.landType);

      if (extracted.ratePerCent !== undefined) {
        setRatePerCent(String(extracted.ratePerCent));
        setRatePerAcre(String(extracted.ratePerAcre ?? extracted.ratePerCent * 100));
      } else if (extracted.ratePerAcre !== undefined) {
        setRatePerAcre(String(extracted.ratePerAcre));
        setRatePerCent(String(Math.round(extracted.ratePerAcre / 100)));
      }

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
              placeholder="Paste coordinates (15.8281, 78.0373) or Google Maps link..."
              className="w-full rounded-full border border-white/15 bg-white/[0.04] py-2 pr-3 pl-9 text-xs text-white placeholder-white/40 outline-none transition-colors focus:border-[#C084FC]/60"
            />
          </div>
          <button
            type="submit"
            className="btn-primary-pill shrink-0 px-3 py-2 text-xs whitespace-nowrap cursor-pointer"
          >
            Parse &amp; Pin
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
                {/* Radius Filter Pills */}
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

                {/* Summary Card */}
                <div className="rounded-2xl border border-white/12 bg-[#0A0A1A]/80 p-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                    <span className="font-display text-xs font-semibold tracking-wider text-[#C084FC] uppercase">
                      Radius Summary ({radiusKm} km)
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

                <form onSubmit={handleSavePin} className="space-y-3.5">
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
                  <label className="mb-1 block text-[11px] text-white/60">Client Name</label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g. SBI Kurnool Main / Mr. Reddy"
                    className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-xs text-white placeholder-white/35 outline-none focus:border-[#C084FC]/60"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-white/60">Valuer Name</label>
                  <input
                    type="text"
                    required
                    value={valuerName}
                    onChange={(e) => setValuerName(e.target.value)}
                    placeholder="e.g. R. Venkatesh, MRICS"
                    className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-xs text-white placeholder-white/35 outline-none focus:border-[#C084FC]/60"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-white/60">Location</label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Bellary Road, Kurnool, AP"
                    className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-xs text-white placeholder-white/35 outline-none focus:border-[#C084FC]/60"
                  />
                </div>

                {/* Automatic Per Cent <-> Per Acre Rate Conversion */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-white/60">
                      Rate / Cent (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={ratePerCent}
                      onChange={(e) => handleRatePerCentChange(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 font-mono text-xs text-white outline-none focus:border-[#C084FC]/60"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-white/60">
                      Rate / Acre (₹)
                    </label>
                    <input
                      type="number"
                      min={100}
                      required
                      value={ratePerAcre}
                      onChange={(e) => handleRatePerAcreChange(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 font-mono text-xs text-white outline-none focus:border-[#C084FC]/60"
                    />
                  </div>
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
                    className="btn-primary-pill flex-1 py-3 text-xs font-medium disabled:opacity-60 cursor-pointer"
                  >
                    {savingPin
                      ? editingPinId
                        ? 'Updating Pin...'
                        : 'Saving Pin...'
                      : editingPinId
                        ? 'Update Pin'
                        : 'Save Valuation Pin'}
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

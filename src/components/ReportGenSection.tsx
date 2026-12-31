import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  MapPin,
  Printer,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  LandType,
  ValuationPin,
  formatINR,
  getStoreNotice,
  valuationRepo,
} from '../services/valuationStore';
import {
  ReportTemplate,
  SitePhoto,
  downloadReportDocx,
  listTemplates,
  parseSampleReportToTemplate,
  populateTemplateText,
} from '../services/reportGenerator';

interface ReportGenSectionProps {
  userEmail: string | null;
  onOpenAuth: (mode: 'app' | 'login') => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

const LAND_TYPES: LandType[] = [
  'Residential',
  'Agricultural',
  'Commercial',
  'Industrial',
  'Open Plot / Layout',
];

async function fileToSitePhoto(file: File): Promise<SitePhoto> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image'));
      el.src = objectUrl;
    });

    const isPng = file.type === 'image/png';
    const canvas = document.createElement('canvas');
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    canvas.width = Math.max(1, Math.round((img.naturalWidth || 800) * scale));
    canvas.height = Math.max(1, Math.round((img.naturalHeight || 600) * scale));
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.88);
    return {
      id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dataUrl,
      caption: '',
      width: canvas.width,
      height: canvas.height,
      imageType: isPng ? 'png' : 'jpg',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ReportGenSection({ userEmail, onOpenAuth }: ReportGenSectionProps) {
  const sampleInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [pins, setPins] = useState<ValuationPin[]>([]);
  const [storeNotice, setStoreNotice] = useState<string | null>(null);
  const [pinQuery, setPinQuery] = useState('');
  const [debouncedPinQuery, setDebouncedPinQuery] = useState('');
  const [selectedPinId, setSelectedPinId] = useState<string>('');
  const [templates, setTemplates] = useState<ReportTemplate[]>(() => listTemplates());
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    () => listTemplates()[0].id
  );

  // Extra details form pre-filled from selected pin
  const [bankName, setBankName] = useState('');
  const [clientName, setClientName] = useState('');
  const [valuerName, setValuerName] = useState('');
  const [surveyNumber, setSurveyNumber] = useState('');
  const [landType, setLandType] = useState<LandType>('Residential');
  const [location, setLocation] = useState('');
  const [ratePerCent, setRatePerCent] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [sitePhotos, setSitePhotos] = useState<SitePhoto[]>([]);

  const [parsingSample, setParsingSample] = useState(false);
  const [sampleStatus, setSampleStatus] = useState<string | null>(null);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [downloadingDocx, setDownloadingDocx] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const applyPinToForm = (pin: ValuationPin) => {
    setSelectedPinId(pin.id);
    setBankName(pin.clientName);
    setClientName(pin.clientName);
    setValuerName(pin.valuerName);
    setSurveyNumber(pin.surveyNumber);
    setLandType(pin.landType);
    setLocation(pin.location);
    setRatePerCent(pin.ratePerCent);
    setNotes(pin.notes);
  };

  useEffect(() => {
    if (!userEmail) return;
    valuationRepo.listPins().then((loaded) => {
      setPins(loaded);
      setStoreNotice(getStoreNotice());
      if (loaded.length > 0) {
        applyPinToForm(loaded[0]);
      }
    });
  }, [userEmail]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedPinQuery(pinQuery), 150);
    return () => clearTimeout(timer);
  }, [pinQuery]);

  const filteredPins = useMemo(() => {
    const q = debouncedPinQuery.trim().toLowerCase();
    if (!q) return pins;
    return pins.filter((p) => {
      return (
        p.clientName.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.surveyNumber.toLowerCase().includes(q) ||
        p.valuerName.toLowerCase().includes(q) ||
        p.landType.toLowerCase().includes(q)
      );
    });
  }, [pins, debouncedPinQuery]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? templates[0],
    [templates, selectedTemplateId]
  );

  const selectedPinBase = useMemo(
    () => pins.find((p) => p.id === selectedPinId) ?? pins[0] ?? null,
    [pins, selectedPinId]
  );

  const editedPin: ValuationPin | null = useMemo(() => {
    if (!selectedPinBase) return null;
    return {
      ...selectedPinBase,
      clientName,
      valuerName,
      surveyNumber,
      landType,
      location,
      ratePerCent,
      ratePerAcre: Math.round(ratePerCent * 100),
      notes,
    };
  }, [selectedPinBase, clientName, valuerName, surveyNumber, landType, location, ratePerCent, notes]);

  const handleSampleUpload = async (file: File) => {
    setSampleError(null);
    setParsingSample(true);
    setSampleStatus('Reading sample report...');

    try {
      const created = await parseSampleReportToTemplate(file, setSampleStatus);
      const updated = listTemplates();
      setTemplates(updated);
      setSelectedTemplateId(created.id);
      setSampleStatus(`Saved template: "${created.name}"`);
      setTimeout(() => setSampleStatus(null), 3500);
    } catch (err) {
      setSampleError(
        err instanceof Error
          ? err.message
          : 'Could not parse sample. Upload a valid .docx, .pdf, or image.'
      );
      setSampleStatus(null);
    } finally {
      setParsingSample(false);
    }
  };

  const handlePhotosSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (list.length === 0) return;

    const converted = await Promise.all(list.map(fileToSitePhoto));
    setSitePhotos((prev) => [...prev, ...converted]);
  };

  const handleCaptionChange = (id: string, caption: string) => {
    setSitePhotos((prev) => prev.map((p) => (p.id === id ? { ...p, caption } : p)));
  };

  const handleRemovePhoto = (id: string) => {
    setSitePhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const handleDownloadDocx = async () => {
    if (!editedPin) return;
    setExportError(null);
    setExportStatus(null);
    setDownloadingDocx(true);
    try {
      await downloadReportDocx(activeTemplate, editedPin, bankName, sitePhotos, pins);
      setExportStatus('Downloaded .docx report!');
      setTimeout(() => setExportStatus(null), 3000);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Failed to generate .docx report.'
      );
    } finally {
      setDownloadingDocx(false);
    }
  };

  const handlePrintPdf = () => {
    setExportError(null);
    window.print();
  };

  return (
    <section
      id="report-gen"
      className="relative overflow-hidden bg-[#03030A] px-6 py-24 lg:px-8 lg:py-32"
    >
      <div className="relative mx-auto max-w-6xl">
        {/* Centered Floating 3D Translucent Violet-Indigo Sphere + Overlapping Header */}
        <div className="relative flex flex-col items-center pt-12 pb-10 text-center sm:pt-16">
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.9, ease: EASE }}
            className="pointer-events-none relative flex h-56 w-56 items-center justify-center rounded-full sm:h-72 sm:w-72"
            aria-hidden="true"
          >
            <div
              className="absolute -inset-10 rounded-full opacity-50 blur-3xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(108,59,255,0.45) 0%, rgba(26,0,255,0.28) 45%, transparent 75%)',
              }}
            />
            <div
              className="relative h-full w-full overflow-hidden rounded-full border border-[#C084FC]/30"
              style={{
                background:
                  'radial-gradient(circle at 35% 28%, rgba(192,132,252,0.28) 0%, rgba(108,59,255,0.22) 38%, rgba(26,0,255,0.16) 68%, rgba(3,3,10,0.92) 100%)',
                boxShadow:
                  'inset 0 0 42px rgba(192, 132, 252, 0.25), inset -18px -24px 50px rgba(3, 3, 10, 0.85), 0 0 60px rgba(108, 59, 255, 0.28)',
              }}
            />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.7, ease: EASE }}
            className="relative z-10 -mt-24 max-w-2xl sm:-mt-28"
          >
            <h2 className="font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Automated Reports
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-white/65 sm:text-base">
              GeoValuer turns your reference bank templates, saved map pins, and site photos into
              ready-to-sign DOCX and PDF valuation reports—without broken tables or manual
              formatting.
            </p>
          </motion.div>
        </div>

        {/* 2-Column Overview Cards */}
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#070714]/75 p-6 backdrop-blur-xl">
            <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-xl border border-white/[0.07] bg-[#04040C]/80">
              <svg viewBox="0 0 360 150" className="h-full w-full" aria-hidden="true">
                <defs>
                  <pattern id="dotGridCard1" width="18" height="18" patternUnits="userSpaceOnUse">
                    <circle cx="2" cy="2" r="1" fill="rgba(255,255,255,0.12)" />
                  </pattern>
                </defs>
                <rect width="360" height="150" fill="url(#dotGridCard1)" />
                <path
                  d="M 52 112 L 128 54 L 222 92 L 304 40"
                  fill="none"
                  stroke="rgba(192,132,252,0.55)"
                  strokeWidth="1.75"
                  strokeDasharray="4 5"
                />
                <circle cx="52" cy="112" r="4.5" fill="#1A00FF" stroke="#C084FC" strokeWidth="1.5" />
                <circle cx="128" cy="54" r="4.5" fill="#1A00FF" stroke="#C084FC" strokeWidth="1.5" />
                <circle cx="222" cy="92" r="5" fill="#6C3BFF" stroke="#FFFFFF" strokeWidth="1.5" />
                <circle cx="304" cy="40" r="14" fill="rgba(108,59,255,0.24)" />
                <circle cx="304" cy="40" r="5.5" fill="#FFFFFF" />
              </svg>

              <div className="absolute right-3 bottom-2.5 flex items-center gap-1.5 rounded-full border border-white/15 bg-[#070714]/90 px-3 py-1 font-mono text-[10px] text-[#C084FC]">
                <MapPin className="h-3 w-3" />
                <span>Sy. 408/B · 15.8281° N</span>
              </div>
            </div>

            <p className="relative mt-4 text-xs leading-relaxed text-white/75 sm:text-sm">
              Auto-fills client name, survey number, coordinates, and per-cent/per-acre rates
              straight from any saved map pin.
            </p>
          </div>

          <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#070714]/75 p-6 backdrop-blur-xl">
            <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-xl border border-white/[0.07] bg-[#04040C]/80">
              <div
                className="absolute inset-0 opacity-60"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(59, 130, 246, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(59, 130, 246, 0.16) 1px, transparent 1px)',
                  backgroundSize: '28px 28px',
                }}
                aria-hidden="true"
              />
              <div className="relative flex flex-col items-center">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#60A5FA]/50 bg-[#0A0F2C]/90 text-white"
                  style={{
                    boxShadow:
                      '0 0 28px rgba(59, 130, 246, 0.45), inset 0 0 14px rgba(96, 165, 250, 0.25)',
                  }}
                >
                  <Check className="h-6 w-6 text-[#93C5FD]" strokeWidth={2.5} />
                </div>
                <span className="mt-2 font-mono text-[10px] tracking-[0.18em] text-[#93C5FD]/85 uppercase">
                  DOCX / PDF Verified
                </span>
              </div>
            </div>

            <p className="relative mt-4 text-xs leading-relaxed text-white/75 sm:text-sm">
              Upload a bank&apos;s reference DOCX/PDF once and generate pixel-perfect, bank-ready
              reports in seconds.
            </p>
          </div>
        </div>

        {/* Dedicated Report Generation Workspace */}
        <div className="mt-10">
          {!userEmail ? (
            <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-white/15 bg-[#0A0A1A]/85 p-6 backdrop-blur-xl sm:flex-row sm:px-8">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.04] text-[#C084FC]">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-sm font-semibold text-white">
                    Login to Generate Bank Reports
                  </p>
                  <p className="mt-0.5 text-xs text-white/60">
                    Sign in to pick any saved map pin, upload a sample template, embed site
                    photos, and export DOCX or PDF reports.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="btn-primary-pill shrink-0 px-6 py-3 text-xs font-medium cursor-pointer"
              >
                Login to Generate Reports
              </button>
            </div>
          ) : (
            <div className="glass-card overflow-hidden p-5 sm:p-7">
              {/* Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4 text-[#C084FC]" />
                  <h3 className="font-display text-base font-semibold text-white">
                    Bank Report Generator
                  </h3>
                  <span className="rounded-full border border-[#C084FC]/35 bg-[#6C3BFF]/15 px-2.5 py-0.5 text-[10px] text-[#C084FC]">
                    {userEmail}
                  </span>
                </div>
                <span className="text-[11px] text-white/50">
                  {pins.length} saved {pins.length === 1 ? 'pin' : 'pins'} available
                </span>
              </div>

              {/* Searchable Saved Pins Picker */}
              {storeNotice && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-950/40 px-3.5 py-2 text-xs text-amber-200">
                  <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>{storeNotice}</span>
                </div>
              )}
              <div className="mt-5 rounded-2xl border border-white/12 bg-white/[0.02] p-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <p className="text-[11px] font-medium tracking-wider text-[#C084FC] uppercase">
                    1. Select Saved Pin
                  </p>
                  <div className="relative w-full sm:max-w-xs">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
                    <input
                      type="text"
                      value={pinQuery}
                      onChange={(e) => setPinQuery(e.target.value)}
                      placeholder="Filter by client, survey no., location, valuer, type..."
                      className="w-full rounded-full border border-white/15 bg-[#04040C] py-1.5 pr-4 pl-9 text-xs text-white placeholder-white/40 outline-none focus:border-[#C084FC]/60"
                    />
                  </div>
                </div>

                {filteredPins.length === 0 ? (
                  <p className="mt-4 text-center text-xs text-white/50">
                    No saved pins match &ldquo;{pinQuery}&rdquo;.
                  </p>
                ) : (
                  <div className="mt-3 grid max-h-48 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredPins.map((pin) => {
                      const isSelected = pin.id === selectedPinId;
                      return (
                        <button
                          key={pin.id}
                          type="button"
                          onClick={() => applyPinToForm(pin)}
                          className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all cursor-pointer ${
                            isSelected
                              ? 'border-[#C084FC] bg-[#6C3BFF]/20 shadow-[0_0_20px_rgba(108,59,255,0.25)]'
                              : 'border-white/10 bg-[#04040C]/70 hover:border-white/25'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-[#C084FC]">
                              {pin.surveyNumber}
                            </span>
                            <span className="rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[10px] text-white/75">
                              {pin.landType}
                            </span>
                          </div>
                          <p className="mt-1 truncate w-full text-xs font-medium text-white">
                            {pin.clientName}
                          </p>
                          <p className="mt-0.5 truncate w-full text-[11px] text-white/55">
                            {pin.location}
                          </p>
                          <div className="mt-2 flex w-full items-center justify-between text-[10px] text-white/60">
                            <span>{formatINR(pin.ratePerCent)}/cent</span>
                            <span>{pin.valuerName}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Inline Generator Workspace */}
              {editedPin && (
                <div className="mt-6 grid gap-6 lg:grid-cols-12">
                  {/* Left Controls */}
                  <div className="space-y-4 lg:col-span-5">
                    {/* Template Picker & Sample Upload */}
                    <div className="rounded-2xl border border-white/12 bg-white/[0.02] p-4">
                      <p className="text-[11px] font-medium tracking-wider text-[#C084FC] uppercase">
                        2. Template &amp; Sample Upload
                      </p>
                      <div className="mt-2.5 space-y-2.5">
                        <select
                          value={selectedTemplateId}
                          onChange={(e) => setSelectedTemplateId(e.target.value)}
                          className="w-full rounded-xl border border-white/15 bg-[#0A0A1A] px-3 py-2 text-xs text-white outline-none focus:border-[#C084FC]/60"
                        >
                          {templates.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                              {tpl.name}
                            </option>
                          ))}
                        </select>

                        <input
                          ref={sampleInputRef}
                          type="file"
                          accept=".docx,.pdf,image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleSampleUpload(f);
                            e.target.value = '';
                          }}
                        />

                        <button
                          type="button"
                          disabled={parsingSample}
                          onClick={() => sampleInputRef.current?.click()}
                          className="btn-ghost-pill flex w-full items-center justify-center gap-2 py-2 text-xs text-white/85 disabled:opacity-60 cursor-pointer"
                        >
                          <Upload
                            className={`h-3.5 w-3.5 text-[#C084FC] ${parsingSample ? 'animate-pulse' : ''}`}
                          />
                          {parsingSample
                            ? 'Parsing Sample...'
                            : 'Upload Sample Report (.docx / .pdf / img)'}
                        </button>

                        {sampleStatus && (
                          <p className="flex items-center gap-1.5 text-[11px] text-[#C084FC]">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            {sampleStatus}
                          </p>
                        )}
                        {sampleError && (
                          <p className="flex items-center gap-1.5 text-[11px] text-red-300">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            {sampleError}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Extra Details & Site Photos */}
                    <div className="space-y-3 rounded-2xl border border-white/12 bg-white/[0.02] p-4">
                      <p className="text-[11px] font-medium tracking-wider text-[#C084FC] uppercase">
                        3. Report Details &amp; Site Photos
                      </p>

                      <div>
                        <label className="mb-1 block text-[11px] text-white/60">
                          Bank / Institution Name
                        </label>
                        <input
                          type="text"
                          value={bankName}
                          onChange={(e) => setBankName(e.target.value)}
                          className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs text-white outline-none focus:border-[#C084FC]/60"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="mb-1 block text-[11px] text-white/60">Client Name</label>
                          <input
                            type="text"
                            value={clientName}
                            onChange={(e) => setClientName(e.target.value)}
                            className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs text-white outline-none focus:border-[#C084FC]/60"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-white/60">Valuer Name</label>
                          <input
                            type="text"
                            value={valuerName}
                            onChange={(e) => setValuerName(e.target.value)}
                            className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs text-white outline-none focus:border-[#C084FC]/60"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="mb-1 block text-[11px] text-white/60">
                            Survey Number
                          </label>
                          <input
                            type="text"
                            value={surveyNumber}
                            onChange={(e) => setSurveyNumber(e.target.value)}
                            className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs text-white outline-none focus:border-[#C084FC]/60"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-white/60">Land Type</label>
                          <select
                            value={landType}
                            onChange={(e) => setLandType(e.target.value as LandType)}
                            className="w-full rounded-xl border border-white/15 bg-[#0A0A1A] px-3 py-2 text-xs text-white outline-none focus:border-[#C084FC]/60"
                          >
                            {LAND_TYPES.map((lt) => (
                              <option key={lt} value={lt}>
                                {lt}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="mb-1 block text-[11px] text-white/60">
                            Rate / Cent (₹)
                          </label>
                          <input
                            type="number"
                            value={ratePerCent}
                            onChange={(e) => setRatePerCent(Number(e.target.value) || 0)}
                            className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#C084FC]/60"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-white/60">Location</label>
                          <input
                            type="text"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs text-white outline-none focus:border-[#C084FC]/60"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] text-white/60">
                          Site Inspection Notes
                        </label>
                        <textarea
                          rows={3}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          className="w-full resize-none rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs leading-relaxed text-white outline-none focus:border-[#C084FC]/60"
                        />
                      </div>

                      {/* Site Photos */}
                      <div className="border-t border-white/10 pt-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-medium text-white/75">
                            Site Photos ({sitePhotos.length})
                          </span>
                          <input
                            ref={photoInputRef}
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              handlePhotosSelected(e.target.files);
                              e.target.value = '';
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => photoInputRef.current?.click()}
                            className="btn-ghost-pill inline-flex items-center gap-1.5 px-3 py-1 text-[11px] text-white/90 cursor-pointer"
                          >
                            <Camera className="h-3 w-3 text-[#C084FC]" />
                            Add Site Photos
                          </button>
                        </div>

                        {sitePhotos.length > 0 && (
                          <div className="mt-2.5 space-y-2">
                            {sitePhotos.map((photo, idx) => (
                              <div
                                key={photo.id}
                                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-2"
                              >
                                <img
                                  src={photo.dataUrl}
                                  alt={photo.caption || `Site Photo ${idx + 1}`}
                                  loading="lazy"
                                  decoding="async"
                                  className="h-11 w-14 shrink-0 rounded-lg object-cover"
                                />
                                <input
                                  type="text"
                                  value={photo.caption}
                                  onChange={(e) => handleCaptionChange(photo.id, e.target.value)}
                                  placeholder="Caption (e.g. Front Elevation)"
                                  className="flex-1 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-[11px] text-white placeholder-white/35 outline-none focus:border-[#C084FC]/60"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRemovePhoto(photo.id)}
                                  aria-label="Remove photo"
                                  className="text-white/45 hover:text-red-300 cursor-pointer"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Export Actions */}
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={handlePrintPdf}
                          className="btn-ghost-pill inline-flex items-center justify-center gap-2 py-2.5 text-xs font-medium text-white cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5 text-[#C084FC]" />
                          Print / Save as PDF
                        </button>
                        <button
                          type="button"
                          disabled={downloadingDocx}
                          onClick={handleDownloadDocx}
                          className="btn-primary-pill inline-flex items-center justify-center gap-2 py-2.5 text-xs font-medium disabled:opacity-60 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {downloadingDocx ? 'Generating...' : 'Download .docx'}
                        </button>
                      </div>

                      {exportStatus && (
                        <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#C084FC]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {exportStatus}
                        </p>
                      )}
                      {exportError && (
                        <p className="flex items-center justify-center gap-1.5 text-[11px] text-red-300">
                          <AlertCircle className="h-3.5 w-3.5" />
                          {exportError}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Live A4 Print-Ready Preview */}
                  <div className="rounded-2xl border border-white/12 bg-[#0B0B18] p-4 sm:p-6 lg:col-span-7">
                    <div className="mb-3 flex items-center justify-between text-[11px] text-white/50">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 text-[#C084FC]" />
                        Live A4 Report Preview
                      </span>
                      <span className="font-mono">{surveyNumber}</span>
                    </div>

                    <div
                      id="gv-print-sheet"
                      className="mx-auto max-w-[680px] rounded-lg bg-white p-7 text-gray-900 shadow-xl sm:p-9"
                    >
                      <header className="border-b-2 border-[#6C3BFF] pb-4 text-center">
                        <h1 className="font-display text-lg font-bold tracking-wide text-gray-950 uppercase">
                          {populateTemplateText(activeTemplate.headerTitle, editedPin, bankName)}
                        </h1>
                        <p className="mt-1 text-xs font-medium text-gray-600">
                          Prepared for:{' '}
                          {populateTemplateText(
                            bankName.trim() || activeTemplate.bankName,
                            editedPin,
                            bankName
                          )}
                        </p>
                      </header>

                      <div className="mt-5 space-y-4">
                        {activeTemplate.sections.map((sec, idx) => (
                          <section key={idx}>
                            <h3 className="text-xs font-bold tracking-wide text-gray-900 uppercase">
                              {populateTemplateText(sec.heading, editedPin, bankName)}
                            </h3>
                            <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-gray-700">
                              {populateTemplateText(sec.body, editedPin, bankName)}
                            </p>
                          </section>
                        ))}

                        {sitePhotos.length > 0 && (
                          <section>
                            <h3 className="text-xs font-bold tracking-wide text-gray-900 uppercase">
                              Site Photographs
                            </h3>
                            <div className="mt-2.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                              {sitePhotos.map((photo, idx) => (
                                <figure
                                  key={photo.id}
                                  className="break-inside-avoid rounded-md border border-gray-200 p-1.5"
                                >
                                  <img
                                    src={photo.dataUrl}
                                    alt={photo.caption || `Site Photo ${idx + 1}`}
                                    loading="lazy"
                                    decoding="async"
                                    className="h-36 w-full rounded object-cover"
                                  />
                                  <figcaption className="mt-1.5 text-center text-[11px] text-gray-600">
                                    {photo.caption.trim() || `Site Photo ${idx + 1}`}
                                  </figcaption>
                                </figure>
                              ))}
                            </div>
                          </section>
                        )}
                      </div>

                      <footer className="mt-7 border-t border-gray-200 pt-4">
                        <p className="text-[11px] italic leading-relaxed text-gray-500">
                          {populateTemplateText(
                            activeTemplate.footerDisclaimer,
                            editedPin,
                            bankName
                          )}
                        </p>
                      </footer>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

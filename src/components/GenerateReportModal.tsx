import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  Download,
  FileText,
  Printer,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { ValuationPin } from '../services/valuationStore';
import {
  ReportTemplate,
  SitePhoto,
  downloadReportDocx,
  listTemplates,
  parseSampleReportToTemplate,
  populateTemplateText,
} from '../services/reportGenerator';

interface GenerateReportModalProps {
  pin: ValuationPin | null;
  onClose: () => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

async function fileToSitePhoto(file: File): Promise<SitePhoto> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image'));
      el.src = objectUrl;
    });

    // Normalize to JPEG/PNG data URL so docx ImageRun works across all browser image formats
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

export function GenerateReportModal({ pin, onClose }: GenerateReportModalProps) {
  const sampleInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [templates, setTemplates] = useState<ReportTemplate[]>(() => listTemplates());
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    () => listTemplates()[0].id
  );

  // Editable fields pre-filled from pin
  const [bankName, setBankName] = useState('');
  const [clientName, setClientName] = useState('');
  const [valuerName, setValuerName] = useState('');
  const [surveyNumber, setSurveyNumber] = useState('');
  const [location, setLocation] = useState('');
  const [ratePerCent, setRatePerCent] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [sitePhotos, setSitePhotos] = useState<SitePhoto[]>([]);

  const [parsingSample, setParsingSample] = useState(false);
  const [sampleStatus, setSampleStatus] = useState<string | null>(null);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [downloadingDocx, setDownloadingDocx] = useState(false);

  useEffect(() => {
    if (!pin) return;
    setBankName(pin.clientName);
    setClientName(pin.clientName);
    setValuerName(pin.valuerName);
    setSurveyNumber(pin.surveyNumber);
    setLocation(pin.location);
    setRatePerCent(pin.ratePerCent);
    setNotes(pin.notes);
    setSitePhotos([]);
    setTemplates(listTemplates());
  }, [pin]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) ?? templates[0],
    [templates, selectedTemplateId]
  );

  const editedPin: ValuationPin | null = useMemo(() => {
    if (!pin) return null;
    return {
      ...pin,
      clientName,
      valuerName,
      surveyNumber,
      location,
      ratePerCent,
      ratePerAcre: Math.round(ratePerCent * 100),
      notes,
    };
  }, [pin, clientName, valuerName, surveyNumber, location, ratePerCent, notes]);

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
      setTimeout(() => setSampleStatus(null), 3200);
    } catch {
      setSampleError('Could not parse sample. Upload a valid .docx, .pdf, or image.');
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
    setDownloadingDocx(true);
    try {
      await downloadReportDocx(activeTemplate, editedPin, bankName, sitePhotos);
    } finally {
      setDownloadingDocx(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <AnimatePresence>
      {pin && editedPin && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.3, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden p-4 sm:p-6"
          >
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <FileText className="h-4 w-4 text-[#C084FC]" />
                <h2 className="font-display text-base font-semibold text-white">
                  Generate Valuation Report
                </h2>
                <span className="rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] text-[#C084FC]">
                  {editedPin.surveyNumber}
                </span>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close report generator"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/70 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body Split: Left Controls & Right A4 Live Preview */}
            <div className="mt-4 grid flex-1 gap-5 overflow-hidden lg:grid-cols-12">
              {/* Left Column: Step A & Step B Fields + Step C Export */}
              <div className="flex flex-col justify-between gap-4 overflow-y-auto pr-1 lg:col-span-5">
                <div className="space-y-4">
                  {/* Step A: Template Picker & Sample Upload */}
                  <div className="rounded-2xl border border-white/12 bg-white/[0.02] p-4">
                    <p className="text-[11px] font-medium tracking-wider text-[#C084FC] uppercase">
                      Step A • Template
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

                  {/* Step B: Review & Edit */}
                  <div className="space-y-3 rounded-2xl border border-white/12 bg-white/[0.02] p-4">
                    <p className="text-[11px] font-medium tracking-wider text-[#C084FC] uppercase">
                      Step B • Review &amp; Edit Fields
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

                    {/* Site Photos Uploader */}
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
                                className="h-11 w-14 shrink-0 rounded-lg object-cover"
                              />
                              <input
                                type="text"
                                value={photo.caption}
                                onChange={(e) => handleCaptionChange(photo.id, e.target.value)}
                                placeholder={`Caption (e.g. Front Elevation)`}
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
                </div>

                {/* Step C: Export Actions */}
                <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-3">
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
              </div>

              {/* Right Column: Live A4 Print-Ready Preview */}
              <div className="overflow-y-auto rounded-2xl border border-white/12 bg-[#0B0B18] p-4 sm:p-6 lg:col-span-7">
                <div
                  id="gv-print-sheet"
                  className="mx-auto min-h-[780px] max-w-[680px] rounded-lg bg-white p-8 text-gray-900 shadow-xl sm:p-10"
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

                  <div className="mt-6 space-y-5">
                    {activeTemplate.sections.map((sec, idx) => (
                      <section key={idx}>
                        <h3 className="text-xs font-bold tracking-wide text-gray-900 uppercase">
                          {populateTemplateText(sec.heading, editedPin, bankName)}
                        </h3>
                        <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-gray-700">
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

                  <footer className="mt-8 border-t border-gray-200 pt-4">
                    <p className="text-[11px] italic leading-relaxed text-gray-500">
                      {populateTemplateText(activeTemplate.footerDisclaimer, editedPin, bankName)}
                    </p>
                  </footer>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

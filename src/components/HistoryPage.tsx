import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Download,
  Eye,
  FileText,
  MapPin,
  Pencil,
  Search,
  UserCheck,
  X,
  Map as MapIcon,
} from 'lucide-react';
import {
  ValuationPin,
  exportPinsToCsv,
  formatINR,
  getStoreNotice,
  valuationRepo,
} from '../services/valuationStore';
import { ReportPreviewModal } from './ReportPreviewModal';
import { GenerateReportModal } from './GenerateReportModal';

interface HistoryPageProps {
  onBackHome: () => void;
  onOpenMap: (coords?: { lat: number; lng: number }) => void;
  onEditPin: (pin: ValuationPin) => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export function HistoryPage({ onBackHome, onOpenMap, onEditPin }: HistoryPageProps) {
  const [pins, setPins] = useState<ValuationPin[]>([]);
  const [storeNotice, setStoreNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedPin, setSelectedPin] = useState<ValuationPin | null>(null);
  const [previewReport, setPreviewReport] = useState<{ url: string; filename?: string } | null>(
    null
  );
  const [reportTargetPin, setReportTargetPin] = useState<ValuationPin | null>(null);

  useEffect(() => {
    valuationRepo.listPins().then((loaded) => {
      setPins(loaded);
      setStoreNotice(getStoreNotice());
    });
  }, []);

  const filteredPins = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pins;
    return pins.filter((pin) => {
      return (
        pin.surveyNumber.toLowerCase().includes(q) ||
        pin.clientName.toLowerCase().includes(q) ||
        pin.location.toLowerCase().includes(q) ||
        pin.valuerName.toLowerCase().includes(q) ||
        String(pin.year).includes(q)
      );
    });
  }, [pins, search]);

  return (
    <div className="min-h-screen bg-[#03030A] text-white">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#050514]/90 px-4 py-3.5 backdrop-blur-xl lg:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs text-white/80 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </button>
          <span className="font-display text-sm font-bold tracking-[0.22em] text-white">
            GEOVALUER
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenMap()}
            className="btn-primary-pill inline-flex items-center gap-1.5 px-4 py-1.5 text-xs cursor-pointer"
          >
            <MapIcon className="h-3.5 w-3.5" />
            Map Workspace
          </button>
          <button
            type="button"
            onClick={() => exportPinsToCsv(filteredPins)}
            className="btn-ghost-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#C084FC]" />
            Export CSV
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-medium tracking-[0.2em] text-[#C084FC] uppercase">
              Private Archive
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Valuation History &amp; Records
            </h1>
            <p className="mt-2 text-sm text-white/60">
              Click any record to inspect full ~100-word site notes or jump directly to its map
              pin.
            </p>
          </div>

          {/* Instant Search Bar */}
          <div className="relative w-full md:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#C084FC]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search survey no., client, location, valuer, or year..."
              className="w-full rounded-full border border-white/15 bg-white/[0.04] py-2.5 pr-4 pl-10 text-xs text-white placeholder-white/40 outline-none transition-colors focus:border-[#C084FC]/60"
            />
          </div>
        </div>

        {/* Records Count */}
        {storeNotice && (
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-950/40 px-4 py-2.5 text-xs text-amber-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{storeNotice}</span>
          </div>
        )}
        <div className="mt-6 flex items-center justify-between text-xs text-white/50">
          <span>
            Showing <strong className="text-white/90">{filteredPins.length}</strong> of{' '}
            {pins.length} saved valuation pins
          </span>
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="text-[#C084FC] hover:underline cursor-pointer"
            >
              Clear filter
            </button>
          )}
        </div>

        {/* Searchable Table */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-white/12 bg-[#0A0A1A]/65 backdrop-blur-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] text-[11px] font-medium tracking-wider text-white/50 uppercase">
                  <th className="px-5 py-3.5">Survey No.</th>
                  <th className="px-5 py-3.5">Client Name</th>
                  <th className="px-5 py-3.5">Location</th>
                  <th className="px-5 py-3.5">Valuer Name</th>
                  <th className="px-5 py-3.5">Rate / Cent</th>
                  <th className="px-5 py-3.5">Rate / Acre</th>
                  <th className="px-5 py-3.5">Type</th>
                  <th className="px-5 py-3.5">Year</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {filteredPins.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-12 text-center text-white/50">
                      No valuation records match &ldquo;{search}&rdquo;.
                    </td>
                  </tr>
                ) : (
                  filteredPins.map((pin) => (
                    <tr
                      key={pin.id}
                      onClick={() => setSelectedPin(pin)}
                      className="cursor-pointer transition-colors hover:bg-[#6C3BFF]/10"
                    >
                      <td className="px-5 py-4 font-mono font-medium text-[#C084FC]">
                        <span className="inline-flex items-center gap-1.5">
                          {pin.surveyNumber}
                          {pin.reportUrl && (
                            <FileText
                              className="h-3.5 w-3.5 text-[#C084FC]/80"
                              aria-label="Report attached"
                            />
                          )}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-medium text-white">{pin.clientName}</td>
                      <td className="px-5 py-4 text-white/70">{pin.location}</td>
                      <td className="px-5 py-4 text-white/80">{pin.valuerName}</td>
                      <td className="px-5 py-4 font-mono text-white">
                        {formatINR(pin.ratePerCent)}
                      </td>
                      <td className="px-5 py-4 font-mono text-white/65">
                        {formatINR(pin.ratePerAcre)}
                      </td>
                      <td className="px-5 py-4">
                        <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-white/80">
                          {pin.landType}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-mono text-white/75">{pin.year}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Click-to-Preview Drawer / Modal */}
      <AnimatePresence>
        {selectedPin && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setSelectedPin(null)}
            className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.35, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-md flex-col justify-between border-l border-white/15 bg-[#060614] p-6 shadow-2xl"
            >
              <div className="overflow-y-auto pr-1">
                <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <span className="font-mono text-xs text-[#C084FC]">
                      {selectedPin.surveyNumber} • {selectedPin.year}
                    </span>
                    <h2 className="mt-1 font-display text-xl font-semibold text-white">
                      {selectedPin.clientName}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPin(null)}
                    aria-label="Close preview"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/70 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-[#6C3BFF]/35 bg-[#6C3BFF]/10 p-3.5">
                      <p className="text-[11px] text-[#C084FC]">Rate / Cent</p>
                      <p className="mt-1 font-display text-lg font-semibold text-white">
                        {formatINR(selectedPin.ratePerCent)}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                      <p className="text-[11px] text-white/50">Rate / Acre</p>
                      <p className="mt-1 font-display text-lg font-semibold text-white">
                        {formatINR(selectedPin.ratePerAcre)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-white/50">Valuer</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#C084FC]">
                        <UserCheck className="h-3.5 w-3.5" />
                        {selectedPin.valuerName}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-white/50">Location</span>
                      <span className="text-right text-white/90">{selectedPin.location}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-white/50">Land Type</span>
                      <span className="text-white/90">{selectedPin.landType}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-white/50">Coordinates</span>
                      <span className="font-mono text-white/80">
                        {selectedPin.lat.toFixed(5)}, {selectedPin.lng.toFixed(5)}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                    <p className="text-[11px] font-medium tracking-wider text-white/50 uppercase">
                      Site Inspection Notes
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-white/80">
                      {selectedPin.notes || 'No notes recorded for this valuation pin.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-2.5 border-t border-white/10 pt-4">
                {selectedPin.reportUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewReport({
                        url: selectedPin.reportUrl!,
                        filename: selectedPin.reportFilename,
                      })
                    }
                    className="btn-ghost-pill flex w-full items-center justify-center gap-2 py-2.5 text-xs font-medium text-white cursor-pointer"
                  >
                    <Eye className="h-4 w-4 text-[#C084FC]" />
                    Preview Report
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const target = selectedPin;
                    setSelectedPin(null);
                    setReportTargetPin(target);
                  }}
                  className="btn-ghost-pill flex w-full items-center justify-center gap-2 py-2.5 text-xs font-medium text-white cursor-pointer"
                >
                  <FileText className="h-4 w-4 text-[#C084FC]" />
                  Generate Report
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const coords = { lat: selectedPin.lat, lng: selectedPin.lng };
                      setSelectedPin(null);
                      onOpenMap(coords);
                    }}
                    className="btn-primary-pill flex items-center justify-center gap-2 py-3 text-xs font-medium cursor-pointer"
                  >
                    <MapPin className="h-4 w-4" />
                    View on Map
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedPin;
                      setSelectedPin(null);
                      onEditPin(target);
                    }}
                    className="btn-ghost-pill flex items-center justify-center gap-2 py-3 text-xs font-medium text-white cursor-pointer"
                  >
                    <Pencil className="h-4 w-4 text-[#C084FC]" />
                    Edit Pin
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ReportPreviewModal report={previewReport} onClose={() => setPreviewReport(null)} />
      <GenerateReportModal pin={reportTargetPin} onClose={() => setReportTargetPin(null)} />
    </div>
  );
}

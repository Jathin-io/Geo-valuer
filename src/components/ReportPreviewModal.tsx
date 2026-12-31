import { motion, AnimatePresence } from 'framer-motion';
import { Download, FileText, X } from 'lucide-react';

interface ReportPreviewModalProps {
  report: { url: string; filename?: string } | null;
  onClose: () => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export function ReportPreviewModal({ report, onClose }: ReportPreviewModalProps) {
  const isPdf = report
    ? report.filename?.toLowerCase().endsWith('.pdf') ||
      report.url.startsWith('data:application/pdf') ||
      report.url.toLowerCase().includes('.pdf')
    : false;

  return (
    <AnimatePresence>
      {report && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.3, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden p-4 sm:p-6"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-2.5 truncate">
                <FileText className="h-4 w-4 shrink-0 text-[#C084FC]" />
                <span className="truncate font-display text-sm font-medium text-white">
                  {report.filename || 'Attached Valuation Report'}
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <a
                  href={report.url}
                  download={report.filename || 'geovaluer-report'}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary-pill inline-flex items-center gap-1.5 px-4 py-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close report preview"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/70 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="mt-4 flex-1 overflow-hidden rounded-2xl border border-white/10 bg-[#04040C]">
              {isPdf ? (
                <iframe
                  src={report.url}
                  title={report.filename || 'Valuation Report PDF'}
                  className="h-full w-full"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center overflow-auto p-4">
                  <img
                    src={report.url}
                    alt={report.filename || 'Valuation Report Preview'}
                    className="max-h-full max-w-full rounded-lg object-contain"
                  />
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

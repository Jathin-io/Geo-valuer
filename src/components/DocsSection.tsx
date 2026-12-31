import { useState } from 'react';
import { motion } from 'framer-motion';
import { Terminal, Copy, Check } from 'lucide-react';

const EASE = [0.22, 1, 0.36, 1] as const;

const DOC_SNIPPETS = [
  {
    id: 'lookup',
    label: 'Parcel Valuation API',
    code: `curl -X POST https://api.geovaluer.ai/v2/parcels/valuate \\
  -H "Authorization: Bearer gv_live_9f82a..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "parcel_id": "408-B",
    "coordinates": [51.5142, -0.0931],
    "standard": "RICS_RED_BOOK_2026"
  }'`,
  },
  {
    id: 'report',
    label: 'Bank PDF Webhook',
    code: `{
  "event": "report.compiled",
  "parcel_id": "408-B",
  "valuation_usd": 6872800,
  "confidence": 0.984,
  "pdf_url": "https://vault.geovaluer.ai/reports/GV-2026-408B.pdf",
  "sha256_audit": "7c4a8d09ca3762af61e59520943dc264"
}`,
  },
];

export function DocsSection() {
  const [activeId, setActiveId] = useState(DOC_SNIPPETS[0].id);
  const [copied, setCopied] = useState(false);

  const current = DOC_SNIPPETS.find((s) => s.id === activeId) ?? DOC_SNIPPETS[0];

  const handleCopy = () => {
    navigator.clipboard?.writeText(current.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section id="docs" className="relative py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.7, ease: EASE }}
          className="glass-card grid gap-8 p-7 sm:p-10 lg:grid-cols-12"
        >
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <p className="text-xs font-medium tracking-[0.2em] text-[#C084FC] uppercase">
                Docs &amp; API
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white">
                Built for lender pipelines &amp; GIS teams.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-white/60">
                Integrate automated parcel valuation, GeoJSON boundary extraction, and signed bank
                report generation directly into your core banking or CRM workflow.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap gap-2.5">
              {DOC_SNIPPETS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveId(tab.id)}
                  className={`rounded-full px-4 py-2 text-xs font-medium transition-all cursor-pointer ${
                    activeId === tab.id
                      ? 'bg-white text-[#03030A]'
                      : 'border border-white/15 bg-white/[0.03] text-white/70 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#040410]">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <span className="flex items-center gap-2 font-mono text-xs text-white/55">
                  <Terminal className="h-3.5 w-3.5 text-[#C084FC]" />
                  {current.label}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 text-[11px] text-white/70 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-[#C084FC]" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed text-white/85">
                <code>{current.code}</code>
              </pre>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

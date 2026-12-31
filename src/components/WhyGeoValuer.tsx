import { motion } from 'framer-motion';
import { Layers, Radar, FileSpreadsheet } from 'lucide-react';

const EASE = [0.22, 1, 0.36, 1] as const;

const FEATURES = [
  {
    icon: Radar,
    tag: '01 · Spatial Intelligence',
    title: 'Sub-Second Parcel Lock',
    description:
      'Resolve cadastral boundaries, road frontage, elevation contours, and municipal zoning overlays from a single coordinate or title ID.',
    stat: '140+ GIS Layers',
  },
  {
    icon: Layers,
    tag: '02 · Neural Comparables',
    title: 'AI Comparable Synthesis',
    description:
      'Automatically weight recent land transactions by proximity, parcel geometry, FAR allowance, and market velocity with transparent adjustments.',
    stat: '98.2% Model Fit',
  },
  {
    icon: FileSpreadsheet,
    tag: '03 · Bank Compliance',
    title: 'One-Click Bank Reports',
    description:
      'Export RICS Red Book, IVS, and institutional lender templates with cryptographic audit trails, comp maps, and valuer sign-off blocks.',
    stat: '18s Avg. Export',
  },
];

export function WhyGeoValuer() {
  return (
    <section id="features" className="relative py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.7, ease: EASE }}
          className="max-w-2xl"
        >
          <p className="text-xs font-medium tracking-[0.2em] text-[#C084FC] uppercase">
            Why GeoValuer?
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Engineered for valuers who refuse guesswork.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-white/60">
            Replace fragmented GIS portals, manual spreadsheets, and repetitive Word formatting with
            one unified intelligence layer.
          </p>
        </motion.div>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {FEATURES.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.7, delay: idx * 0.1, ease: EASE }}
                className="glass-card glass-card-hover flex flex-col justify-between p-8"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-gradient-to-br from-[#1A00FF]/30 to-[#6C3BFF]/20">
                      <Icon className="h-5 w-5 text-[#C084FC]" />
                    </div>
                    <span className="font-mono text-[11px] tracking-wider text-white/45 uppercase">
                      {item.tag}
                    </span>
                  </div>

                  <h3 className="mt-7 font-display text-xl font-semibold tracking-tight text-white">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-white/60">{item.description}</p>
                </div>

                <div className="mt-8 border-t border-white/10 pt-5">
                  <span className="font-display text-sm font-medium text-white/90">{item.stat}</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

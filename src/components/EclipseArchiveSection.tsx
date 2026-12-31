import { motion } from 'framer-motion';
import { MapPin, Radar, IndianRupee, Camera, Shield } from 'lucide-react';

const EASE = [0.22, 1, 0.36, 1] as const;

const ARCHIVE_CARDS = [
  { icon: MapPin, label: 'Auto Pin Drop' },
  { icon: Radar, label: 'Radius Lookup' },
  { icon: IndianRupee, label: 'Per Cent ↔ Acre' },
  { icon: Camera, label: 'Site Photos' },
  { icon: Shield, label: 'Private Archive' },
];

export function EclipseArchiveSection() {
  return (
    <section className="relative overflow-hidden bg-[#03030A] px-6 py-28 lg:px-8 lg:py-36">
      <div className="mx-auto max-w-6xl">
        {/* Dramatic Solar-Eclipse Ring Visual */}
        <div className="relative flex flex-col items-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.95, ease: EASE }}
            className="relative flex h-56 w-56 items-center justify-center sm:h-72 sm:w-72"
            aria-hidden="true"
          >
            {/* Deep Electric Indigo Aura Behind Eclipse */}
            <div
              className="absolute -inset-16 rounded-full opacity-70 blur-[70px]"
              style={{
                background:
                  'radial-gradient(circle at 32% 50%, rgba(192,132,252,0.5) 0%, rgba(108,59,255,0.48) 32%, rgba(26,0,255,0.42) 55%, transparent 78%)',
              }}
            />

            {/* Pitch-Black Sphere with Sharp Left Crescent Eclipse Rim */}
            <div
              className="relative h-full w-full rounded-full bg-[#03030A]"
              style={{
                boxShadow: [
                  '-2px 0 3px 0 rgba(255, 255, 255, 0.98)',
                  '-6px 0 18px 1px rgba(192, 132, 252, 0.85)',
                  '-16px 0 48px 4px rgba(108, 59, 255, 0.65)',
                  '-30px 0 90px 10px rgba(26, 0, 255, 0.45)',
                  'inset 2px 0 8px rgba(255, 255, 255, 0.25)',
                ].join(', '),
              }}
            >
              {/* Razor-Sharp SVG Left Crescent Rim Highlight */}
              <svg
                viewBox="0 0 200 200"
                className="pointer-events-none absolute -inset-px h-[calc(100%+2px)] w-[calc(100%+2px)]"
              >
                <defs>
                  <linearGradient id="eclipseCrescent" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#6C3BFF" stopOpacity="0" />
                    <stop offset="22%" stopColor="#C084FC" stopOpacity="0.9" />
                    <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
                    <stop offset="78%" stopColor="#C084FC" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#1A00FF" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M 100 2 A 98 98 0 0 0 100 198"
                  fill="none"
                  stroke="url(#eclipseCrescent)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </motion.div>

          {/* Centered Text Beneath the Eclipse */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.8, delay: 0.12, ease: EASE }}
            className="mt-12 max-w-2xl text-center"
          >
            <h2 className="font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Every Detail Saved
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-white/65 sm:text-base">
              All your past valuations from 2020 onward live in one private, searchable map—no more
              local rate inquiries.
            </p>
          </motion.div>
        </div>

        {/* 5-Column Row of Compact Dark Glassmorphic Cards */}
        <div className="mt-14 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {ARCHIVE_CARDS.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.65, delay: idx * 0.08, ease: EASE }}
                whileHover={{ y: -5 }}
                className="group relative flex flex-col items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#0A0A1A]/65 px-4 py-7 text-center backdrop-blur-xl transition-all duration-300 hover:border-violet-400/50 hover:shadow-[0_14px_40px_-10px_rgba(108,59,255,0.45)]"
              >
                {/* Soft violet backlighting on hover */}
                <div
                  className="pointer-events-none absolute -bottom-8 left-1/2 h-16 w-28 -translate-x-1/2 rounded-full bg-[#6C3BFF]/40 opacity-0 blur-xl transition-opacity duration-300 group-hover:opacity-100"
                  aria-hidden="true"
                />

                <div className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-[#C084FC] transition-colors duration-300 group-hover:border-violet-400/40 group-hover:text-white">
                  <Icon className="h-4.5 w-4.5" />
                </div>

                <span className="relative mt-4 font-display text-xs font-medium tracking-wide text-white/85 transition-colors group-hover:text-white sm:text-sm">
                  {card.label}
                </span>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

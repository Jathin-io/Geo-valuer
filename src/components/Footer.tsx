import { motion } from 'framer-motion';
import { MapPin, Radio } from 'lucide-react';

interface FooterProps {
  onOpenApp: (mode: 'app' | 'login') => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export function Footer({ onOpenApp }: FooterProps) {
  return (
    <footer className="relative overflow-hidden bg-[#03030A] pt-24">
      {/* Final CTA Header */}
      <div className="relative z-10 mx-auto max-w-4xl px-6 text-center lg:px-8">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.8, ease: EASE }}
          className="font-display text-3xl font-semibold tracking-tight text-white sm:text-5xl"
        >
          Ready to digitize your land valuation workflow?
        </motion.h2>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.75, delay: 0.12, ease: EASE }}
          className="mt-9"
        >
          <motion.button
            type="button"
            onClick={() => onOpenApp('app')}
            whileHover={{ y: -2 }}
            whileTap={{ y: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="btn-primary-pill px-8 py-3.5 text-sm font-medium cursor-pointer"
          >
            Launch GeoValuer
          </motion.button>
        </motion.div>
      </div>

      {/* Top Half of Dark Glowing Smartphone UI Peeking Over Fading Perspective Grid Floor */}
      <div className="relative mt-16 flex flex-col items-center overflow-hidden pt-8">
        {/* Horizon Glow */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-56 opacity-80"
          style={{
            background:
              'radial-gradient(ellipse 75% 65% at 50% 100%, rgba(108, 59, 255, 0.42) 0%, rgba(26, 0, 255, 0.24) 48%, transparent 80%)',
          }}
          aria-hidden="true"
        />

        {/* Fading Purple-Blue Perspective Grid Floor */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 overflow-hidden"
          style={{ perspective: '420px' }}
          aria-hidden="true"
        >
          <div
            className="absolute -inset-x-24 -bottom-14 h-64 opacity-55"
            style={{
              transform: 'rotateX(68deg)',
              transformOrigin: 'bottom center',
              backgroundImage:
                'linear-gradient(to right, rgba(192, 132, 252, 0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(108, 59, 255, 0.42) 1px, transparent 1px)',
              backgroundSize: '42px 34px',
              maskImage: 'linear-gradient(to top, rgba(0,0,0,1) 15%, rgba(0,0,0,0) 95%)',
              WebkitMaskImage:
                'linear-gradient(to top, rgba(0,0,0,1) 15%, rgba(0,0,0,0) 95%)',
            }}
          />
        </div>

        {/* Peeking Smartphone Frame (Top Half) */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.9, ease: EASE }}
          className="relative z-10 w-[300px] sm:w-[340px]"
        >
          <div
            className="pointer-events-none absolute -inset-4 -z-10 rounded-t-[48px] opacity-55 blur-2xl"
            style={{
              background:
                'radial-gradient(circle, rgba(108,59,255,0.5) 0%, rgba(26,0,255,0.28) 65%, transparent 80%)',
            }}
            aria-hidden="true"
          />

          <div className="rounded-t-[40px] border border-b-0 border-white/20 bg-[#04040C] p-3 pb-0 shadow-[0_-10px_50px_rgba(108,59,255,0.25),inset_0_1px_0_rgba(255,255,255,0.18)]">
            <div className="mx-auto mb-3 h-4 w-20 rounded-full border border-white/[0.06] bg-black" />
            <div className="h-44 rounded-t-[28px] border border-b-0 border-white/10 bg-gradient-to-b from-[#08081A] to-[#04040C] px-5 pt-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#C084FC] shadow-[0_0_10px_#C084FC]" />
                  <span className="font-display text-[11px] font-semibold tracking-wider text-white">
                    GEOVALUER • Kurnool • Radius Active
                  </span>
                </div>
                <Radio className="h-3.5 w-3.5 text-[#C084FC]" />
              </div>

              <div className="mt-5 flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-[#C084FC]" />
                  <div>
                    <p className="text-xs font-medium text-white">14 Archived Pins</p>
                    <p className="text-[10px] text-white/45">2.0 km live radius</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#6C3BFF]/25 px-2.5 py-0.5 font-mono text-[10px] text-[#C084FC]">
                  SYNCED
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Minimal Footer Line */}
      <div className="relative z-10 border-t border-white/[0.08] bg-[#03030A] py-6 text-center">
        <p className="text-xs text-white/40">© 2026 GeoValuer • Private Valuation Workspace</p>
      </div>
    </footer>
  );
}

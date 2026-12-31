import { motion } from 'framer-motion';

interface HeroProps {
  onOpenApp: (mode: 'app' | 'login') => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export function Hero({ onOpenApp }: HeroProps) {
  return (
    <section className="relative flex h-screen min-h-[700px] w-full flex-col items-center justify-end overflow-hidden bg-[#03030A] px-6 pb-20 sm:pb-24 lg:pb-28">
      {/* Massive Cosmic Arc (top-half hemisphere cropped above the viewport) */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 bottom-[32%] flex items-end justify-center sm:bottom-[34%]"
        aria-hidden="true"
      >
        {/* Intense Cobalt-Violet Outer Bloom */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.4, ease: EASE }}
          className="relative flex items-center justify-center"
        >
          {/* Deep outer atmospheric bloom (radial-gradient without heavy CSS blur pass) */}
          <div
            className="absolute bottom-[-140px] h-[560px] w-[1400px] rounded-full opacity-60 sm:w-[1800px]"
            style={{
              background:
                'radial-gradient(ellipse at 50% 35%, rgba(108, 59, 255, 0.48) 0%, rgba(26, 0, 255, 0.35) 38%, rgba(3, 3, 10, 0) 72%)',
            }}
          />

          {/* Secondary soft magenta-lavender rim aura */}
          <div
            className="absolute bottom-[-60px] h-[280px] w-[1040px] rounded-full opacity-50 sm:w-[1440px]"
            style={{
              background:
                'radial-gradient(ellipse at 50% 30%, rgba(192, 132, 252, 0.36) 0%, rgba(108, 59, 255, 0.26) 42%, transparent 72%)',
            }}
          />

          {/* Giant Cropped Hemisphere */}
          <div
            className="relative h-[1700px] w-[1700px] shrink-0 rounded-full bg-[#03030A] sm:h-[2200px] sm:w-[2200px] lg:h-[2600px] lg:w-[2600px]"
            style={{
              boxShadow: [
                // Razor-sharp white-blue-violet rim light
                '0 2px 3px 0 rgba(255, 255, 255, 0.95)',
                '0 5px 14px 1px rgba(147, 197, 253, 0.65)',
                '0 12px 36px 4px rgba(108, 59, 255, 0.72)',
                // Intense cobalt-violet outer bloom
                '0 32px 110px 14px rgba(26, 0, 255, 0.58)',
                '0 60px 180px 28px rgba(108, 59, 255, 0.35)',
                // Subtle inner rim reflection
                'inset 0 -2px 10px 0 rgba(192, 132, 252, 0.45)',
                'inset 0 -18px 60px 0 rgba(26, 0, 255, 0.25)',
              ].join(', '),
            }}
          >
            {/* Subtle animated light pulse / lens flare gliding smoothly along the inner edge */}
            <motion.div
              className="will-change-transform absolute inset-0 rounded-full"
              initial={{ rotate: -22, opacity: 0 }}
              animate={{
                rotate: [-22, 22, -22],
                opacity: [0.55, 1, 0.55],
              }}
              transition={{
                rotate: { duration: 14, repeat: Infinity, ease: 'easeInOut' },
                opacity: { duration: 7, repeat: Infinity, ease: 'easeInOut' },
              }}
            >
              {/* Flare anchored at the bottom-most inner edge (6 o'clock) of the circle */}
              <div className="absolute bottom-[-6px] left-1/2 -translate-x-1/2">
                {/* Wide soft flare streak */}
                <div
                  className="h-3 w-48 rounded-full blur-[6px] sm:w-72"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(192,132,252,0.5) 25%, rgba(255,255,255,0.95) 50%, rgba(147,197,253,0.5) 75%, transparent 100%)',
                  }}
                />
                {/* Crisp pinpoint core */}
                <div
                  className="absolute top-1/2 left-1/2 h-2 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white blur-[2px]"
                  style={{
                    boxShadow: '0 0 24px 6px rgba(192, 132, 252, 0.85)',
                  }}
                />
              </div>
            </motion.div>
          </div>
        </motion.div>
      </div>

      {/* Subtle vignette at very bottom for clean transition into next section */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#03030A] to-transparent"
        aria-hidden="true"
      />

      {/* Centerpiece Content */}
      <div className="relative z-10 mx-auto flex max-w-5xl flex-col items-center text-center">
        {/* Wide-tracked uppercase display wordmark */}
        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.1, ease: EASE }}
          className="font-display text-3xl font-semibold tracking-[0.42em] text-white uppercase sm:text-5xl sm:tracking-[0.52em] lg:text-6xl lg:tracking-[0.58em]"
          style={{
            textShadow: '0 0 40px rgba(192, 132, 252, 0.25)',
            paddingLeft: '0.52em',
          }}
        >
          GEOVALUER
        </motion.h1>

        {/* Crisp uppercase subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.25, ease: EASE }}
          className="mt-5 text-[11px] font-medium tracking-[0.34em] text-[#D1D5DB] uppercase sm:mt-6 sm:text-xs sm:tracking-[0.4em]"
        >
          VALUATION THAT SIMPLY WORKS
        </motion.p>

        {/* Solid white pill button + tiny caption */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4, ease: EASE }}
          className="mt-10 flex flex-col items-center"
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

          <p className="mt-4 text-[11px] tracking-wide text-white/45">
            Historical archives from 2020 onward • Free tier ready
          </p>
        </motion.div>
      </div>
    </section>
  );
}

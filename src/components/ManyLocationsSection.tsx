import { motion } from 'framer-motion';

const EASE = [0.22, 1, 0.36, 1] as const;

// Generate 3D dotted halftone globe points in cobalt-blue and violet
const HALFTONE_DOTS = (() => {
  const dots: { cx: number; cy: number; r: number; color: string; opacity: number }[] = [];
  const latCount = 15;
  for (let i = 1; i < latCount; i++) {
    const phi = (i / latCount) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const lonCount = Math.max(8, Math.round(sinPhi * 28));
    for (let j = 0; j < lonCount; j++) {
      const theta = (j / lonCount) * Math.PI * 2;
      const x = sinPhi * Math.sin(theta);
      const y = -cosPhi;
      const z = sinPhi * Math.cos(theta);
      if (z > -0.25) {
        const isViolet = (i + j) % 3 === 0;
        dots.push({
          cx: 150 + x * 116,
          cy: 150 + y * 116,
          r: z > 0.55 ? 2.1 : z > 0.1 ? 1.55 : 1.05,
          color: isViolet ? '#C084FC' : '#3B82F6',
          opacity: Math.max(0.14, Math.min(0.95, 0.28 + z * 0.7)),
        });
      }
    }
  }
  return dots;
})();

export function ManyLocationsSection() {
  return (
    <section id="map-lookup" className="relative overflow-hidden bg-[#03030A] px-6 py-28 lg:px-8 lg:py-36">
      <div className="mx-auto max-w-6xl">
        {/* Globe + Floating Stat Callouts */}
        <div className="relative flex flex-col items-center justify-center lg:flex-row lg:gap-6">
          {/* Left Floating Stat Callout */}
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.75, ease: EASE }}
            className="mb-8 flex items-center gap-4 lg:mb-0 lg:w-64 lg:justify-end"
          >
            <div className="text-center lg:text-right">
              <p className="font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                2020+
              </p>
              <p className="mt-1.5 text-xs tracking-wide text-white/55">
                historical archive years
              </p>
            </div>
            {/* Thin dotted pointer line */}
            <div className="hidden items-center lg:flex" aria-hidden="true">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C084FC]" />
              <span className="h-px w-16 border-t border-dashed border-[#C084FC]/50" />
            </div>
          </motion.div>

          {/* Centerpiece Rotating 3D Dotted Halftone Globe */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.95, ease: EASE }}
            className="relative flex items-center justify-center"
          >
            {/* Ambient Cobalt-Violet Glow */}
            <div
              className="pointer-events-none absolute -inset-10 rounded-full opacity-55 blur-3xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(26,0,255,0.45) 0%, rgba(108,59,255,0.3) 45%, transparent 75%)',
              }}
              aria-hidden="true"
            />

            <motion.svg
              viewBox="0 0 300 300"
              className="relative h-64 w-64 sm:h-80 sm:w-80"
              animate={{ rotate: 360 }}
              transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}
              aria-label="Rotating 3D dotted halftone globe"
            >
              <defs>
                <radialGradient id="halftoneGlobeBg" cx="45%" cy="40%" r="55%">
                  <stop offset="0%" stopColor="#6C3BFF" stopOpacity="0.22" />
                  <stop offset="65%" stopColor="#1A00FF" stopOpacity="0.1" />
                  <stop offset="100%" stopColor="#03030A" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="150" cy="150" r="126" fill="url(#halftoneGlobeBg)" />
              <circle
                cx="150"
                cy="150"
                r="117"
                fill="none"
                stroke="rgba(108,59,255,0.22)"
                strokeWidth="1"
                strokeDasharray="3 6"
              />
              {HALFTONE_DOTS.map((dot, idx) => (
                <circle
                  key={idx}
                  cx={dot.cx}
                  cy={dot.cy}
                  r={dot.r}
                  fill={dot.color}
                  fillOpacity={dot.opacity}
                />
              ))}
            </motion.svg>
          </motion.div>

          {/* Right Floating Stat Callout */}
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.75, delay: 0.1, ease: EASE }}
            className="mt-8 flex items-center gap-4 lg:mt-0 lg:w-64 lg:justify-start"
          >
            {/* Thin dotted pointer line */}
            <div className="hidden items-center lg:flex" aria-hidden="true">
              <span className="h-px w-16 border-t border-dashed border-[#60A5FA]/50" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#60A5FA]" />
            </div>
            <div className="text-center lg:text-left">
              <p className="font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                40K+
              </p>
              <p className="mt-1.5 text-xs tracking-wide text-white/55">
                pin records supported smoothly
              </p>
            </div>
          </motion.div>
        </div>

        {/* Centered Headline & Subtitle Beneath Globe */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.8, delay: 0.15, ease: EASE }}
          className="mx-auto mt-12 max-w-2xl text-center"
        >
          <h2 className="font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            Many locations
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-white/65 sm:text-base">
            Drop coordinates or paste any Google Maps link to instantly inspect surrounding
            valuations and rates.
          </p>
        </motion.div>
      </div>
    </section>
  );
}

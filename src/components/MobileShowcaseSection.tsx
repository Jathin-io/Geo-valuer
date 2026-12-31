import { useRef, useState, useEffect } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { Settings, Star, MapPin, Download } from 'lucide-react';

interface MobileShowcaseSectionProps {
  onOpenApp: (mode: 'app' | 'login') => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

// Generate 3D dotted globe coordinates
const GLOBE_DOTS = (() => {
  const dots: { cx: number; cy: number; r: number; opacity: number }[] = [];
  const latSteps = 11;
  for (let i = 1; i < latSteps; i++) {
    const phi = (i / latSteps) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const lonCount = Math.max(6, Math.round(sinPhi * 20));
    for (let j = 0; j < lonCount; j++) {
      const theta = (j / lonCount) * Math.PI - Math.PI / 2;
      const x = sinPhi * Math.sin(theta);
      const y = -cosPhi;
      const z = sinPhi * Math.cos(theta);
      if (z >= -0.15) {
        dots.push({
          cx: 110 + x * 84,
          cy: 110 + y * 84,
          r: z > 0.6 ? 1.8 : 1.25,
          opacity: Math.max(0.16, Math.min(0.95, 0.25 + z * 0.7)),
        });
      }
    }
  }
  return dots;
})();

export function MobileShowcaseSection({ onOpenApp }: MobileShowcaseSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const phoneParallaxY = useTransform(scrollYProgress, [0, 1], [28, -28]);

  const [scanPhase, setScanPhase] = useState<'checking' | 'found'>('checking');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [pinCount, setPinCount] = useState(0);
  const [csvExported, setCsvExported] = useState(false);

  useEffect(() => {
    let active = true;
    const runCycle = () => {
      if (!active) return;
      setScanPhase('checking');
      setElapsedMs(0);
      setPinCount(0);

      const start = performance.now();
      const timerInterval = setInterval(() => {
        if (!active) return;
        const diff = Math.min(1840, Math.round(performance.now() - start));
        setElapsedMs(diff);
      }, 45);

      const foundTimeout = setTimeout(() => {
        clearInterval(timerInterval);
        if (!active) return;
        setElapsedMs(1840);
        setScanPhase('found');
        setPinCount(14);
      }, 1900);

      return () => {
        clearInterval(timerInterval);
        clearTimeout(foundTimeout);
      };
    };

    const cleanupFirst = runCycle();
    const loop = setInterval(() => {
      runCycle();
    }, 6200);

    return () => {
      active = false;
      cleanupFirst?.();
      clearInterval(loop);
    };
  }, []);

  const handleCsvClick = () => {
    setCsvExported(true);
    setTimeout(() => setCsvExported(false), 2000);
  };

  return (
    <section id="why-geovaluer" ref={sectionRef} className="relative px-6 py-20 lg:px-8 lg:py-28">
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.85, ease: EASE }}
        className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-b from-[#070718] via-[#050514] to-[#0B0624] backdrop-blur-md shadow-[0_30px_100px_-20px_rgba(26,0,255,0.28)]"
      >
        {/* Horizon Glow */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-64 opacity-80"
          style={{
            background:
              'radial-gradient(ellipse 80% 55% at 50% 100%, rgba(108, 59, 255, 0.42) 0%, rgba(26, 0, 255, 0.25) 45%, transparent 80%)',
          }}
          aria-hidden="true"
        />

        {/* Glowing Purple-Blue Perspective Grid Floor */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-52 overflow-hidden"
          style={{ perspective: '420px' }}
          aria-hidden="true"
        >
          <div
            className="absolute -inset-x-24 -bottom-16 h-72 opacity-55"
            style={{
              transform: 'rotateX(68deg)',
              transformOrigin: 'bottom center',
              backgroundImage:
                'linear-gradient(to right, rgba(192, 132, 252, 0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(108, 59, 255, 0.4) 1px, transparent 1px)',
              backgroundSize: '44px 36px',
              maskImage: 'linear-gradient(to top, rgba(0,0,0,1) 15%, rgba(0,0,0,0) 95%)',
              WebkitMaskImage:
                'linear-gradient(to top, rgba(0,0,0,1) 15%, rgba(0,0,0,0) 95%)',
            }}
          />
        </div>

        {/* Content Grid */}
        <div className="relative z-10 grid items-center gap-12 px-7 py-14 sm:px-12 sm:py-16 lg:grid-cols-12 lg:px-16 lg:py-20">
          {/* Left Column */}
          <div className="lg:col-span-6">
            <h2 className="font-display text-4xl leading-[1.05] font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl">
              <span className="block">Fast.</span>
              <span className="block text-white/95">Accurate.</span>
              <span className="block bg-gradient-to-r from-white via-[#E9D5FF] to-[#C084FC] bg-clip-text text-transparent">
                Bank-Ready.
              </span>
            </h2>

            <p className="mt-6 max-w-md text-base leading-relaxed text-white/65 sm:text-lg">
              Works seamlessly on desktop and mobile during site visits.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onOpenApp('app')}
                className="btn-primary-pill px-6 py-3 text-xs sm:text-sm cursor-pointer"
              >
                Open Map App
              </button>

              <button
                type="button"
                onClick={handleCsvClick}
                className="btn-ghost-pill inline-flex items-center gap-2 px-5 py-3 text-xs text-white/80 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[#C084FC]" />
                {csvExported ? 'CSV Backup Ready' : 'Instant CSV backup & export'}
              </button>
            </div>
          </div>

          {/* Right Column: Floating Straight-On Dark-Mode Smartphone Frame */}
          <div className="flex justify-center lg:col-span-6 lg:justify-end">
            <motion.div
              style={{ y: phoneParallaxY }}
              className="will-change-transform relative w-full max-w-[300px]"
            >
              {/* Soft outer rim glow behind phone */}
              <div
                className="pointer-events-none absolute -inset-4 -z-10 rounded-[48px] opacity-45 blur-2xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(108,59,255,0.5) 0%, rgba(26,0,255,0.25) 60%, transparent 80%)',
                }}
              />

              {/* Smartphone Hardware Frame */}
              <div className="relative overflow-hidden rounded-[40px] border border-white/20 bg-[#04040C] p-3 shadow-[0_25px_70px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.18)]">
                {/* Dynamic Island / Speaker Notch */}
                <div className="mx-auto mb-2.5 h-4 w-20 rounded-full bg-black border border-white/[0.06]" />

                {/* Inner Screen */}
                <div className="relative flex min-h-[440px] flex-col justify-between overflow-hidden rounded-[30px] border border-white/10 bg-gradient-to-b from-[#070716] via-[#04040E] to-[#08051A] px-4 py-5">
                  {/* Top Bar */}
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[11px] font-bold tracking-[0.22em] text-white">
                      GEOVALUER
                    </span>
                    <div className="flex items-center gap-2 text-white/60">
                      <Star className="h-3.5 w-3.5 transition-colors hover:text-[#C084FC]" />
                      <Settings className="h-3.5 w-3.5 transition-colors hover:text-white" />
                    </div>
                  </div>

                  {/* Location Pill */}
                  <div className="mt-4 flex justify-center">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-[10px] font-medium text-white/85 backdrop-blur-md">
                      <MapPin className="h-3 w-3 text-[#C084FC]" />
                      <span>Kurnool, AP • 2 km radius</span>
                    </div>
                  </div>

                  {/* Center: 3D Dotted Globe + Pulsing Violet Button */}
                  <div className="relative my-4 flex flex-1 items-center justify-center">
                    <motion.svg
                      viewBox="0 0 220 220"
                      className="h-52 w-52"
                      animate={{ rotate: 360 }}
                      transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
                    >
                      <defs>
                        <radialGradient id="globeAura" cx="50%" cy="50%" r="50%">
                          <stop offset="0%" stopColor="#6C3BFF" stopOpacity="0.28" />
                          <stop offset="70%" stopColor="#1A00FF" stopOpacity="0.12" />
                          <stop offset="100%" stopColor="#03030A" stopOpacity="0" />
                        </radialGradient>
                      </defs>
                      <circle cx="110" cy="110" r="98" fill="url(#globeAura)" />
                      <circle
                        cx="110"
                        cy="110"
                        r="85"
                        fill="none"
                        stroke="rgba(192,132,252,0.22)"
                        strokeWidth="1"
                      />
                      {GLOBE_DOTS.map((dot, idx) => (
                        <circle
                          key={idx}
                          cx={dot.cx}
                          cy={dot.cy}
                          r={dot.r}
                          fill="#C084FC"
                          fillOpacity={dot.opacity}
                        />
                      ))}
                    </motion.svg>

                    {/* Pulsing Violet Circular Button */}
                    <button
                      type="button"
                      onClick={() =>
                        setScanPhase((prev) => (prev === 'checking' ? 'found' : 'checking'))
                      }
                      className="group absolute flex h-28 w-28 flex-col items-center justify-center rounded-full border border-[#C084FC]/60 bg-[#0A0820]/85 text-center backdrop-blur-xl shadow-[0_0_40px_rgba(108,59,255,0.65),inset_0_0_20px_rgba(192,132,252,0.25)] transition-transform hover:scale-105 cursor-pointer"
                    >
                      {/* Outer Pulse Ring */}
                      <motion.span
                        className="pointer-events-none absolute inset-0 rounded-full border border-[#C084FC]/60"
                        animate={{ scale: [1, 1.32], opacity: [0.65, 0] }}
                        transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
                      />

                      <AnimatePresence mode="wait">
                        {scanPhase === 'checking' ? (
                          <motion.div
                            key="checking"
                            initial={{ opacity: 0, scale: 0.92 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.92 }}
                            transition={{ duration: 0.25, ease: EASE }}
                            className="px-2"
                          >
                            <span className="block font-display text-[11px] font-semibold text-white">
                              Checking...
                            </span>
                            <span className="mt-1 block font-mono text-[9px] text-[#C084FC]">
                              {(elapsedMs / 1000).toFixed(2)}s
                            </span>
                          </motion.div>
                        ) : (
                          <motion.div
                            key="found"
                            initial={{ opacity: 0, scale: 0.92 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.92 }}
                            transition={{ duration: 0.25, ease: EASE }}
                            className="px-2"
                          >
                            <span className="block font-display text-[11px] leading-tight font-semibold text-white">
                              {pinCount} Past Pins Found
                            </span>
                            <span className="mt-1 block font-mono text-[9px] text-[#C084FC]">
                              1.84s • Synced
                            </span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </button>
                  </div>

                  {/* Subtle Bottom Status Text */}
                  <div className="text-center">
                    <p className="text-[10px] tracking-wide text-white/45">
                      Tap to drop new site pin
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}

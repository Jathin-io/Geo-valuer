import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, MapPin, Compass, ShieldAlert } from 'lucide-react';
import { PARCEL_RECORDS } from '../data/mockValuations';

const EASE = [0.22, 1, 0.36, 1] as const;

export function MapLookup() {
  const [selectedId, setSelectedId] = useState(PARCEL_RECORDS[0].id);
  const [query, setQuery] = useState('');

  const filtered = PARCEL_RECORDS.filter(
    (p) =>
      p.code.toLowerCase().includes(query.toLowerCase()) ||
      p.title.toLowerCase().includes(query.toLowerCase()) ||
      p.location.toLowerCase().includes(query.toLowerCase())
  );

  const activeParcel =
    PARCEL_RECORDS.find((p) => p.id === selectedId) ?? PARCEL_RECORDS[0];

  return (
    <section id="map-lookup" className="relative py-24 lg:py-32">
      {/* Ambient Violet Glow */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/4 -z-10 h-[420px] w-[420px] -translate-y-1/2 rounded-full opacity-20 blur-[140px]"
        style={{ background: 'radial-gradient(circle, #6C3BFF 0%, transparent 70%)' }}
      />

      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.7, ease: EASE }}
          className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.2em] text-[#C084FC] uppercase">
              Map Lookup
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Live cadastral lookup &amp; comp engine.
            </h2>
          </div>

          {/* Search Input */}
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter parcel ID or zone..."
              className="w-full rounded-full border border-white/15 bg-white/[0.04] py-2.5 pr-4 pl-10 text-xs text-white placeholder-white/40 outline-none transition-colors focus:border-[#C084FC]/60"
            />
          </div>
        </motion.div>

        {/* Parcel Selector Pills */}
        <div className="mt-8 flex flex-wrap gap-3">
          {(filtered.length > 0 ? filtered : PARCEL_RECORDS).map((parcel) => {
            const isActive = parcel.id === activeParcel.id;
            return (
              <button
                key={parcel.id}
                type="button"
                onClick={() => setSelectedId(parcel.id)}
                className={`rounded-full px-5 py-2 text-xs font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#03030A] shadow-[0_0_24px_rgba(255,255,255,0.28)]'
                    : 'border border-white/15 bg-white/[0.03] text-white/70 hover:border-white/30 hover:text-white'
                }`}
              >
                {parcel.code} · {parcel.title}
              </button>
            );
          })}
        </div>

        {/* Interactive Lookup Workspace */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.75, ease: EASE }}
          className="glass-card mt-8 grid gap-6 p-6 lg:grid-cols-12 lg:p-8"
        >
          {/* Left Interactive Vector Map */}
          <div className="relative flex min-h-[340px] flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#040412] p-5 lg:col-span-6">
            <AnimatePresence mode="wait">
              <motion.svg
                key={activeParcel.id}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.45, ease: EASE }}
                viewBox="0 0 480 280"
                className="absolute inset-0 h-full w-full"
              >
                <defs>
                  <radialGradient id="lookupGlow" cx="50%" cy="50%" r="55%">
                    <stop offset="0%" stopColor="#1A00FF" stopOpacity="0.32" />
                    <stop offset="60%" stopColor="#6C3BFF" stopOpacity="0.12" />
                    <stop offset="100%" stopColor="#03030A" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <rect width="480" height="280" fill="url(#lookupGlow)" />
                {/* Grid lines */}
                <path
                  d="M0 70 H480 M0 140 H480 M0 210 H480 M96 0 V280 M192 0 V280 M288 0 V280 M384 0 V280"
                  stroke="rgba(255,255,255,0.05)"
                  strokeWidth="1"
                />
                {/* Roads */}
                <path
                  d="M15 235 Q180 180 465 215 M30 45 L455 68"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="1.5"
                />
                {/* Parcel Polygon */}
                <polygon
                  points={activeParcel.polygonPoints}
                  fill="rgba(108, 59, 255, 0.24)"
                  stroke="#C084FC"
                  strokeWidth="2.2"
                />
                {/* Comp Pins */}
                {activeParcel.compPins.map((pin) => (
                  <g key={pin.label}>
                    <line
                      x1={activeParcel.centerPin.x}
                      y1={activeParcel.centerPin.y}
                      x2={pin.x}
                      y2={pin.y}
                      stroke="rgba(192,132,252,0.35)"
                      strokeDasharray="3 4"
                      strokeWidth="1.2"
                    />
                    <circle
                      cx={pin.x}
                      cy={pin.y}
                      r="11"
                      fill="#0A0A1A"
                      stroke="#6C3BFF"
                      strokeWidth="1.5"
                    />
                    <text
                      x={pin.x}
                      y={pin.y + 3.5}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {pin.label}
                    </text>
                  </g>
                ))}
                {/* Center Subject Pin */}
                <circle
                  cx={activeParcel.centerPin.x}
                  cy={activeParcel.centerPin.y}
                  r="16"
                  fill="rgba(192,132,252,0.2)"
                />
                <circle
                  cx={activeParcel.centerPin.x}
                  cy={activeParcel.centerPin.y}
                  r="6"
                  fill="#FFFFFF"
                />
              </motion.svg>
            </AnimatePresence>

            <div className="relative z-10 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#03030A]/80 px-3 py-1 font-mono text-[11px] text-white/80 backdrop-blur-md">
                <Compass className="h-3 w-3 text-[#C084FC]" />
                {activeParcel.coordinates}
              </span>
              <span className="rounded-full border border-white/15 bg-[#03030A]/80 px-3 py-1 text-[11px] text-white/75 backdrop-blur-md">
                {activeParcel.areaSqm.toLocaleString()} sqm
              </span>
            </div>

            <div className="relative z-10 mt-auto rounded-xl border border-white/10 bg-[#03030A]/80 p-3.5 backdrop-blur-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-white">{activeParcel.location}</p>
                  <p className="mt-0.5 text-[11px] text-white/55">{activeParcel.zoning}</p>
                </div>
                <div className="text-right">
                  <p className="font-display text-lg font-semibold text-white">
                    {activeParcel.estimatedValue}
                  </p>
                  <p className="text-[11px] text-[#C084FC]">{activeParcel.ratePerSqm}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Details & Comps Table */}
          <div className="flex flex-col justify-between gap-5 lg:col-span-6">
            {/* Parcel Metadata Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
                <p className="text-[11px] text-white/45">Confidence</p>
                <p className="mt-1 font-display text-base font-semibold text-[#C084FC]">
                  {activeParcel.confidence}%
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
                <p className="text-[11px] text-white/45">Flood Zone</p>
                <p className="mt-1 text-xs font-medium text-white/90">{activeParcel.floodRisk}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
                <p className="text-[11px] text-white/45">Topography</p>
                <p className="mt-1 text-xs font-medium text-white/90">{activeParcel.slope}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
                <p className="text-[11px] text-white/45">Frontage</p>
                <p className="mt-1 text-xs font-medium text-white/90">
                  {activeParcel.roadFrontage}
                </p>
              </div>
            </div>

            {/* Comparable Sales List */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-medium text-white">
                  <MapPin className="h-3.5 w-3.5 text-[#C084FC]" />
                  Weighted Comparable Sales
                </span>
                <span className="text-[11px] text-white/45">Adjusted for FAR &amp; Recency</span>
              </div>

              <div className="divide-y divide-white/[0.08]">
                {activeParcel.comparables.map((comp) => (
                  <div
                    key={comp.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#6C3BFF]/40 bg-[#6C3BFF]/15 font-mono text-[10px] text-[#C084FC]">
                        {comp.id}
                      </span>
                      <div>
                        <p className="font-medium text-white/90">{comp.address}</p>
                        <p className="text-[11px] text-white/45">
                          {comp.distance} · {comp.date}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-white/90">
                        ${comp.pricePerSqm.toLocaleString()}/sqm
                      </p>
                      <p className="text-[11px] text-white/45">{comp.similarity}% match</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs text-white/60">
              <span className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#C084FC]" />
                Zero title caveats or environmental liens detected.
              </span>
              <span className="font-mono text-[11px] text-white/45">Live Registry</span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

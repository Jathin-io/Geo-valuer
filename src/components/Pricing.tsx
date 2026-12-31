import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';

interface PricingProps {
  onOpenApp: (mode: 'app' | 'login') => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

const PLANS = [
  {
    name: 'Valuer Solo',
    description: 'For independent chartered surveyors and freelance land appraisers.',
    monthly: 149,
    annual: 119,
    featured: false,
    cta: 'Start 14-Day Trial',
    features: [
      '40 AI parcel valuations / month',
      '140+ cadastral & zoning layers',
      'RICS & IVS PDF report exports',
      'Weighted comparable matrix',
    ],
  },
  {
    name: 'Appraisal Firm',
    description: 'Built for multi-valuer practices and regional advisory teams.',
    monthly: 390,
    annual: 310,
    featured: true,
    cta: 'Open GeoValuer',
    features: [
      'Unlimited parcel lookups & comps',
      'Custom bank-panel DOCX/PDF templates',
      '5 team seats with peer sign-off',
      'Automated flood & title risk audit',
      'Priority GIS & registry sync',
    ],
  },
  {
    name: 'Enterprise Bank Panel',
    description: 'For institutional lenders, mortgage underwriters, and national panels.',
    monthly: null,
    annual: null,
    featured: false,
    cta: 'Contact Sales',
    features: [
      'Dedicated VPC & SOC2 Type II',
      'REST API & lender portal webhooks',
      'Custom AVM calibration per region',
      'Unlimited seats & audit retention',
    ],
  },
];

export function Pricing({ onOpenApp }: PricingProps) {
  const [annual, setAnnual] = useState(true);

  return (
    <section id="pricing" className="relative py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.7, ease: EASE }}
          className="mx-auto max-w-2xl text-center"
        >
          <p className="text-xs font-medium tracking-[0.2em] text-[#C084FC] uppercase">Pricing</p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Transparent licensing for every practice.
          </h2>

          {/* Billing Toggle */}
          <div className="mt-8 inline-flex items-center gap-3 rounded-full border border-white/15 bg-white/[0.03] p-1.5">
            <button
              type="button"
              onClick={() => setAnnual(false)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                !annual ? 'bg-white text-[#03030A]' : 'text-white/65 hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                annual ? 'bg-white text-[#03030A]' : 'text-white/65 hover:text-white'
              }`}
            >
              Annual <span className="ml-1 text-[10px] opacity-70">(-20%)</span>
            </button>
          </div>
        </motion.div>

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan, idx) => {
            const price = annual ? plan.annual : plan.monthly;
            return (
              <motion.div
                key={plan.name}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.7, delay: idx * 0.1, ease: EASE }}
                className={`relative flex flex-col justify-between p-8 glass-card ${
                  plan.featured
                    ? 'border-[#C084FC]/45 shadow-[0_0_70px_-15px_rgba(108,59,255,0.38)]'
                    : 'glass-card-hover'
                }`}
              >
                {plan.featured && (
                  <div className="absolute -top-3.5 left-8 rounded-full border border-[#C084FC]/40 bg-[#0A0A1A] px-3.5 py-1 text-[10px] font-medium tracking-[0.15em] text-[#C084FC] uppercase">
                    Most Popular
                  </div>
                )}

                <div>
                  <h3 className="font-display text-xl font-semibold text-white">{plan.name}</h3>
                  <p className="mt-2 text-sm text-white/55">{plan.description}</p>

                  <div className="mt-7 flex items-baseline gap-1.5">
                    {price !== null ? (
                      <>
                        <span className="font-display text-4xl font-semibold tracking-tight text-white">
                          ${price}
                        </span>
                        <span className="text-xs text-white/45">/ month</span>
                      </>
                    ) : (
                      <span className="font-display text-3xl font-semibold tracking-tight text-white">
                        Custom
                      </span>
                    )}
                  </div>

                  <ul className="mt-7 space-y-3 border-t border-white/10 pt-6">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-sm text-white/75">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#C084FC]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenApp('app')}
                  className={`mt-8 w-full py-3 text-xs cursor-pointer ${
                    plan.featured ? 'btn-primary-pill' : 'btn-ghost-pill'
                  }`}
                >
                  {plan.cta}
                </button>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

import { motion } from "framer-motion"
import { ArrowUpRight } from "lucide-react"
import { handleSpotlightMove } from "@/components/landing/MotionPrimitives"

const caseCards = [
  {
    company: "NORTHBEAM CLOUD",
    metric: "3.4×",
    headline: "faster median resolution across 18 enterprise tenants",
  },
  {
    company: "FINLEDGER SYSTEMS",
    metric: "Zero",
    headline: "SLA breaches during Q4 enterprise onboarding surge",
  },
  {
    company: "HARBOR HEALTH",
    metric: "96.1%",
    headline: "CSAT score on Voice AI after-hours clinical triage",
  },
]

export function CustomersSection() {
  return (
    <section
      id="customers"
      className="rx-band-mist relative border-b border-[#0f172a]/8 py-24 sm:py-28"
    >
      <div className="rx-grid-hairlines pointer-events-none absolute inset-0 opacity-45" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-[1240px] px-6 sm:px-10">
        {/* Editorial Testimonial + Tactile Proof Stack */}
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1.18fr)_minmax(0,0.92fr)] lg:items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="rx-eyebrow">
              <span className="size-1.5 rounded-full bg-[#5271ff]" />
              04 · Proven at Scale
            </span>

            <div className="relative mt-6">
              <span
                aria-hidden="true"
                className="pointer-events-none -top-8 -left-3 block select-none font-serif text-[72px] leading-none text-[#5271ff]/22 sm:absolute sm:text-[88px]"
              >
                “
              </span>
              <blockquote className="relative font-serif text-[28px] leading-[1.28] tracking-[-0.01em] text-[#0f172a] sm:pl-6 sm:text-[34px]">
                Before Resolve X, our support engineers spent half their week chasing context
                across Slack, email, and voice logs. Now{" "}
                <em className="italic text-[#3b5bdb]">76% of tier-1 requests</em> close before a
                human ever opens the queue.
              </blockquote>
            </div>

            <div className="mt-8 flex items-center gap-4 sm:pl-6">
              <div className="flex size-11 items-center justify-center rounded-full border border-[#5271ff]/25 bg-gradient-to-b from-white to-[#eff4ff] font-display text-[13px] font-bold text-[#3b5bdb] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_12px_-4px_rgba(82,113,255,0.28)]">
                EK
              </div>
              <div>
                <div className="font-display text-[14.5px] font-semibold text-[#0f172a]">
                  Elena Kovács
                </div>
                <div className="text-[13px] text-[#475569]">
                  VP of Customer Operations · Northbeam Cloud
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Proof Cards */}
          <div className="space-y-3.5">
            {caseCards.map((item, idx) => (
              <motion.div
                key={item.company}
                initial={{ opacity: 0, x: 14 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.48,
                  delay: idx * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
                onMouseMove={handleSpotlightMove}
                className="rx-surface group flex items-center justify-between gap-5 p-5 sm:p-6"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-mono text-[10.5px] tracking-[0.08em] text-[#64748b]">
                    <span>{item.company}</span>
                  </div>
                  <div className="mt-1.5 font-display text-[15px] font-semibold leading-snug tracking-[-0.015em] text-[#0f172a]">
                    {item.headline}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end">
                  <span className="font-display text-[26px] font-bold leading-none tracking-[-0.03em] text-[#3b5bdb] tabular-nums">
                    {item.metric}
                  </span>
                  <ArrowUpRight className="mt-1.5 size-4 text-[#94a3b8] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#5271ff]" />
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

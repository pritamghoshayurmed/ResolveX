import { useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { AlertCircle, CheckCircle2, Clock, Layers } from "lucide-react"
import { handleSpotlightMove } from "@/components/landing/MotionPrimitives"

type Mode = "split" | "before" | "after"

const beforeItems = [
  {
    title: "Fragmented channel silos",
    detail: "Voice logs, WhatsApp threads, and email tickets live in separate tools.",
  },
  {
    title: "Unverified AI deflections",
    detail: "Generic chatbots guess answers without citing your latest runbooks.",
  },
  {
    title: "Manual tenant context switching",
    detail: "Engineers spend 40% of triage time verifying workspace plans and SLAs.",
  },
  {
    title: "No immutable audit trail",
    detail: "Compliance teams lack visibility into AI decisions and PII handling.",
  },
]

const afterItems = [
  {
    title: "Single prioritized queue",
    detail: "Chat, Voice AI, Email, and WhatsApp unified with automatic intent scoring.",
  },
  {
    title: "Citation-locked resolutions",
    detail: "78% of tier-1 requests resolve in < 14s with inline [KB] references.",
  },
  {
    title: "Tenant-isolated by default",
    detail: "Workspace guardrails, RBAC, and SLA timers attach to every thread automatically.",
  },
  {
    title: "Signed audit ledger",
    detail: "Every tool call, redaction, and escalation is logged for SOC 2 & HIPAA.",
  },
]

export function CompareSection() {
  const [mode, setMode] = useState<Mode>("split")

  return (
    <section className="rx-band-atmosphere relative border-b border-[#0f172a]/8 py-24 sm:py-28">
      <div className="rx-dot-micro pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />
      <div className="relative z-10 mx-auto max-w-[1240px] px-6 sm:px-10">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-[560px]">
            <span className="rx-eyebrow">
              <span className="size-1.5 rounded-full bg-[#5271ff]" />
              03 · Operational Shift
            </span>
            <h2 className="mt-4 font-display text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#0f172a] sm:text-[42px]">
              From fragmented queues to{" "}
              <em className="font-serif text-[1.08em] font-normal italic text-[#3b5bdb]">
                calm resolution.
              </em>
            </h2>
          </div>

          {/* Recessed Segmented Control */}
          <div className="rx-well inline-flex p-1">
            {(
              [
                { id: "split", label: "Side by side" },
                { id: "before", label: "Legacy stack" },
                { id: "after", label: "With Resolve X" },
              ] as const
            ).map((tab) => {
              const active = mode === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`relative cursor-pointer rounded-lg px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${active ? "text-white" : "text-[#475569] hover:text-[#0f172a]"
                    }`}
                >
                  {active && (
                    <motion.span
                      layoutId="compare-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#0f172a] shadow-[0_2px_6px_rgba(15,23,42,0.22)]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Comparison Panes */}
        <motion.div
          layout
          className={`mt-12 grid gap-6 ${mode === "split" ? "lg:grid-cols-2" : "mx-auto max-w-[760px]"
            }`}
        >
          <AnimatePresence mode="popLayout">
            {(mode === "split" || mode === "before") && (
              <motion.div
                key="before-pane"
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-2xl border border-[#0f172a]/10 bg-[#e9eef7]/80 p-6 shadow-[inset_0_2px_6px_rgba(15,23,42,0.04)] backdrop-blur-sm sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#0f172a]/8 pb-5">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-xl border border-[#0f172a]/8 bg-white/80 text-[#64748b] shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
                      <Clock className="size-4" />
                    </div>
                    <div>
                      <div className="font-display text-[15.5px] font-semibold text-[#0f172a]">
                        Legacy Support Stack
                      </div>
                      <div className="font-mono text-[11px] text-[#64748b]">
                        4+ disconnected tools
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full border border-[#0f172a]/8 bg-white/80 px-3 py-1 font-mono text-[11px] font-medium text-[#64748b]">
                    4h 12m avg SLA
                  </span>
                </div>

                {/* Visual Latency Comparison Strip */}
                <div className="mt-5 rounded-xl border border-[#0f172a]/6 bg-white/60 p-3">
                  <div className="flex items-center justify-between font-mono text-[10.5px] text-[#64748b]">
                    <span>FIRST RESPONSE DELAY</span>
                    <span>252 min</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#dce3f0]">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: "92%" }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full bg-gradient-to-r from-[#94a3b8] to-[#64748b]"
                    />
                  </div>
                </div>

                <ul className="mt-6 space-y-4">
                  {beforeItems.map((item) => (
                    <li key={item.title} className="flex items-start gap-3">
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#94a3b8]" />
                      <div>
                        <div className="text-[14px] font-medium text-[#1e293b]">{item.title}</div>
                        <div className="mt-0.5 text-[13px] leading-[1.55] text-[#64748b]">
                          {item.detail}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}

            {(mode === "split" || mode === "after") && (
              <motion.div
                key="after-pane"
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.32, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
                onMouseMove={handleSpotlightMove}
                className="rx-surface-featured p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#5271ff]/12 pb-5">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-[#eff4ff] text-[#3b5bdb] ring-1 ring-[#5271ff]/20">
                      <Layers className="size-4" />
                    </div>
                    <div>
                      <div className="font-display text-[15.5px] font-semibold text-[#0f172a]">
                        Resolve X Unified Engine
                      </div>
                      <div className="font-mono text-[11px] text-[#3b5bdb]">
                        1 tenant-isolated workspace
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#eff4ff] px-3 py-1 font-mono text-[11px] font-medium text-[#2563eb] ring-1 ring-[#5271ff]/20">
                    &lt; 14s AI response
                  </span>
                </div>

                {/* Visual Speed Comparison Strip */}
                <div className="mt-5 rounded-xl border border-[#5271ff]/15 bg-[#f4f7ff]/80 p-3">
                  <div className="flex items-center justify-between font-mono text-[10.5px] text-[#3b5bdb]">
                    <span>FIRST RESPONSE DELAY</span>
                    <span className="font-semibold">14 sec · 99.9% faster</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#dbe4ff]">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: "8%" }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.55, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full min-w-[24px] rounded-full bg-gradient-to-r from-[#5271ff] to-[#3b82f6] shadow-[0_0_10px_rgba(82,113,255,0.6)]"
                    />
                  </div>
                </div>

                <ul className="mt-6 space-y-4">
                  {afterItems.map((item) => (
                    <li key={item.title} className="flex items-start gap-3">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#5271ff]" />
                      <div>
                        <div className="text-[14px] font-semibold text-[#0f172a]">{item.title}</div>
                        <div className="mt-0.5 text-[13px] leading-[1.55] text-[#475569]">
                          {item.detail}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  )
}

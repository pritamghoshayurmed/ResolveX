import { useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { RotateCcw, Sparkles, UserCheck } from "lucide-react"
import { handleSpotlightMove } from "@/components/landing/MotionPrimitives"

const automationSteps = [
  { id: "trigger", label: "When confidence ≥ 0.92", offset: "" },
  { id: "action", label: "Resolve & cite [KB-108]", offset: "ml-6 sm:ml-8" },
  { id: "notify", label: "Notify tenant owner", offset: "" },
]

const activityFeed = [
  {
    initials: "RX",
    actor: "Resolve X",
    verb: "resolved",
    target: "SAML ticket",
    meta: "Northbeam · 12s",
    active: true,
    tone: "bg-gradient-to-br from-[#5271ff] to-[#3b5bdb] text-white",
  },
  {
    initials: "EK",
    actor: "Elena",
    verb: "verified",
    target: "KB-108 draft",
    meta: "EU-West · 4m ago",
    active: false,
    tone: "bg-[#e2e8f0] text-[#334155]",
  },
  {
    initials: "VA",
    actor: "Voice AI",
    verb: "triaged",
    target: "Webhook 401",
    meta: "Harbor · 18m ago",
    active: false,
    tone: "bg-[#dbeafe] text-[#1d4ed8]",
  },
  {
    initials: "MV",
    actor: "Marcus",
    verb: "approved",
    target: "Seat quote",
    meta: "Finledger · 1h ago",
    active: false,
    tone: "bg-[#e2e8f0] text-[#334155]",
  },
]

export function WorkflowSection() {
  const [selectedStep, setSelectedStep] = useState("action")
  const [claimed, setClaimed] = useState(false)

  return (
    <section className="rx-light-glow-band relative border-b border-[#0f172a]/8 py-20 sm:py-24">
      <div className="rx-grid-hairlines pointer-events-none absolute inset-0 opacity-45" aria-hidden="true" />

      <div className="relative z-10 mx-auto max-w-[1240px] px-6 sm:px-10">
        {/* Split Editorial Header */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col justify-between gap-6 md:flex-row md:items-end"
        >
          <div className="max-w-[520px]">
            <span className="rx-eyebrow">
              <span className="size-1.5 rounded-full bg-[#5271ff]" />
              For Support Teams
            </span>
            <h2 className="mt-4 font-display text-[34px] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0f172a] sm:text-[44px]">
              Resolve the way your team{" "}
              <em className="font-serif text-[1.08em] font-normal italic text-[#3b5bdb]">
                already works.
              </em>
            </h2>
          </div>

          <p className="max-w-[390px] text-[15px] leading-[1.65] text-[#475569]">
            Operate across chat, Voice AI, email, and WhatsApp in one place. Every action lands in
            one audit trail — with 78% of routine tickets closed in under 14 seconds.
          </p>
        </motion.div>

        {/* 3 Glowing Light-Theme Workflow Cards */}
        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {/* ==============================================================
              CARD 1: AUTOMATIONS
             ============================================================== */}
          <motion.article
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.16 }}
            transition={{ duration: 0.5, delay: 0.02, ease: [0.22, 1, 0.36, 1] }}
            onMouseMove={handleSpotlightMove}
            className="rx-light-glow-card flex flex-col justify-between p-6 sm:p-7"
          >
            {/* Visual Interactive Stack */}
            <div className="flex min-h-[196px] flex-col justify-center gap-3 py-2">
              {automationSteps.map((step) => {
                const isActive = selectedStep === step.id
                return (
                  <div key={step.id} className={`relative ${step.offset}`}>
                    <button
                      type="button"
                      onClick={() => setSelectedStep(step.id)}
                      className={`relative flex w-full max-w-[235px] cursor-pointer items-center justify-between rounded-xl px-4 py-2.5 text-left text-[13px] font-medium transition-all duration-200 ${
                        isActive
                          ? "rx-cobalt-gloss"
                          : "border border-[#0f172a]/8 bg-white/80 text-[#475569] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(15,23,42,0.03)] hover:border-[#5271ff]/30 hover:text-[#0f172a]"
                      }`}
                    >
                      <span className="truncate">{step.label}</span>
                      {isActive && (
                        <Sparkles className="ml-2 size-3.5 shrink-0 text-white/90" aria-hidden="true" />
                      )}
                    </button>

                    {/* Crisp stylized pointer badge on active step */}
                    {isActive && (
                      <motion.svg
                        layoutId="wf-cursor"
                        transition={{ type: "spring", stiffness: 360, damping: 28 }}
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-2.5 right-6 z-20 size-5 drop-shadow-[0_3px_6px_rgba(15,23,42,0.28)] sm:right-10"
                      >
                        <path
                          d="M4.5 3.5L19 11.2L12.6 13.4L10.3 19.6L4.5 3.5Z"
                          fill="#ffffff"
                          stroke="#0f172a"
                          strokeWidth="1.6"
                          strokeLinejoin="round"
                        />
                      </motion.svg>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Card Copy */}
            <div className="pt-5">
              <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#3b5bdb]">
                Automations
              </div>
              <h3 className="mt-1.5 font-display text-[17.5px] font-semibold tracking-[-0.02em] text-[#0f172a]">
                Verify it. It resolves.
              </h3>
              <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[#475569]">
                Resolve X dispatches cited answers the moment confidence passes your tenant rules.
              </p>
            </div>
          </motion.article>

          {/* ==============================================================
              CARD 2: ACTIVITY TIMELINE
             ============================================================== */}
          <motion.article
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.16 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            onMouseMove={handleSpotlightMove}
            className="rx-light-glow-card flex flex-col justify-between p-6 sm:p-7"
          >
            {/* Visual Timeline Feed */}
            <div
              className="relative flex min-h-[196px] flex-col justify-center py-2"
              style={{
                WebkitMaskImage: "linear-gradient(180deg, #000 66%, transparent 100%)",
                maskImage: "linear-gradient(180deg, #000 66%, transparent 100%)",
              }}
            >
              {/* Connecting Vertical Hairline */}
              <div
                aria-hidden="true"
                className="absolute bottom-6 left-[13px] top-6 w-px bg-gradient-to-b from-[#5271ff]/45 via-[#cbd5e1] to-transparent"
              />

              <ul className="relative space-y-3.5">
                {activityFeed.map((item) => (
                  <li key={item.actor + item.target} className="flex items-start gap-3">
                    <span
                      className={`relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold tracking-tight ${item.tone} ${
                        item.active
                          ? "ring-2 ring-[#5271ff]/35 shadow-[0_0_14px_rgba(82,113,255,0.45)]"
                          : "ring-2 ring-white"
                      }`}
                    >
                      {item.initials}
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <div className="truncate text-[12.5px] leading-snug text-[#475569]">
                        <strong className="font-semibold text-[#0f172a]">{item.actor}</strong>{" "}
                        <span>{item.verb}</span>{" "}
                        <strong className="font-semibold text-[#0f172a]">{item.target}</strong>
                      </div>
                      <div className="mt-0.5 font-mono text-[10.5px] text-[#64748b]">{item.meta}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Card Copy */}
            <div className="pt-5">
              <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#3b5bdb]">
                Activity
              </div>
              <h3 className="mt-1.5 font-display text-[17.5px] font-semibold tracking-[-0.02em] text-[#0f172a]">
                See who resolved what.
              </h3>
              <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[#475569]">
                Every AI action, KB citation, and human handoff lands in one log per workspace.
              </p>
            </div>
          </motion.article>

          {/* ==============================================================
              CARD 3: CONTROL & HANDOFF
             ============================================================== */}
          <motion.article
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.16 }}
            transition={{ duration: 0.5, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            onMouseMove={handleSpotlightMove}
            className="rx-light-glow-card flex flex-col justify-between p-6 sm:p-7"
          >
            {/* Visual Snapshot Rows + Luminous Cobalt Action */}
            <div className="flex min-h-[196px] flex-col justify-center gap-2.5 py-2">
              <div className="flex items-center justify-between rounded-xl border border-[#0f172a]/8 bg-white/90 px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.06em] ${
                      claimed
                        ? "bg-[#fef3c7] text-[#b45309]"
                        : "bg-[#eff4ff] text-[#3b5bdb]"
                    }`}
                  >
                    {claimed ? "HUMAN" : "LIVE"}
                  </span>
                  <span className="text-[12.5px] font-medium text-[#0f172a]">
                    Northbeam EU · SAML
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#64748b]">
                  {claimed ? "claimed" : "< 14s"}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#0f172a]/6 bg-[#edf2fb]/80 px-3.5 py-2.5 text-[#64748b]">
                <span className="font-mono text-[11.5px]">snapshot #4821</span>
                <span className="font-mono text-[11px]">
                  {claimed ? "ai standby" : "previous"}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setClaimed((v) => !v)}
                className="rx-cobalt-gloss mt-1.5 flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-[13px] font-semibold tracking-[-0.01em]"
              >
                <AnimatePresence mode="wait">
                  {claimed ? (
                    <motion.span
                      key="resume"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      className="inline-flex items-center gap-2"
                    >
                      <RotateCcw className="size-3.5" />
                      Hand back to AI
                    </motion.span>
                  ) : (
                    <motion.span
                      key="claim"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      className="inline-flex items-center gap-2"
                    >
                      <UserCheck className="size-3.5" />
                      Take over thread
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </div>

            {/* Card Copy */}
            <div className="pt-5">
              <div className="font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#3b5bdb]">
                Control
              </div>
              <h3 className="mt-1.5 font-display text-[17.5px] font-semibold tracking-[-0.02em] text-[#0f172a]">
                Step in in one click.
              </h3>
              <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[#475569]">
                Pause automation or reclaim any thread instantly. Verified drafts stay ready to swap.
              </p>
            </div>
          </motion.article>
        </div>
      </div>
    </section>
  )
}

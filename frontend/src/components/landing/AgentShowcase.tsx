import { useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { CheckCircle2, Cpu, Lock, PhoneCall, Sparkles, Terminal } from "lucide-react"
import { handleSpotlightMove } from "@/components/landing/MotionPrimitives"

interface Scenario {
  id: string
  label: string
  channel: string
  customer: string
  tenant: string
  prompt: string
  tools: string[]
  reply: string
  citation: string
  latency: string
}

const scenarios: Scenario[] = [
  {
    id: "saml",
    label: "Rotate SAML metadata",
    channel: "Email · Enterprise",
    customer: "m.vance@northbeam.io",
    tenant: "northbeam-eu",
    prompt:
      "We updated our Okta IdP certificate. Can you swap our EU-West workspace SAML metadata without logging agents out?",
    tools: ["verify_tenant('northbeam-eu')", "lookup_kb('KB-108')", "stage_saml_cert()"],
    reply:
      "I've validated your new Okta X.509 certificate and staged it as the secondary SAML key for Northbeam EU-West. Active agent sessions will remain uninterrupted during the 24-hour overlap window.",
    citation: "KB-108 · Zero-Downtime SAML Rotation",
    latency: "1.4s",
  },
  {
    id: "billing",
    label: "Check invoice #4092",
    channel: "Live Chat · Billing",
    customer: "ops@finledger.com",
    tenant: "finledger-prod",
    prompt:
      "Our finance team needs a VAT-corrected PDF for invoice #4092 and wants to add 15 seats to Growth.",
    tools: ["fetch_invoice('4092')", "recalculate_vat('DE')", "generate_seat_quote(15)"],
    reply:
      "Invoice #4092 has been regenerated with your German VAT ID and sent to ops@finledger.com. I also prepared a prorated quote for 15 additional Growth seats ready for one-click approval.",
    citation: "Stripe Billing Sync · Verified",
    latency: "1.1s",
  },
  {
    id: "voice",
    label: "After-hours Voice AI",
    channel: "Voice AI · Inbound",
    customer: "+1 (415) 890-3312",
    tenant: "harbor-us",
    prompt:
      "Our webhook endpoint is returning 401s after the v3 SDK upgrade. Can someone walk us through the signature header?",
    tools: ["transcribe_voice()", "lookup_kb('KB-094')", "verify_webhook_secret()"],
    reply:
      "In v3, signatures moved to the X-ResolveX-Signature-256 header using raw request bytes. I've texted a working Node.js verification snippet to your verified developer contact and opened a priority watch.",
    citation: "KB-094 · Webhook Signing v3",
    latency: "0.9s",
  },
]

const waveformHeights = [35, 78, 55, 92, 48, 84, 40]

export function AgentShowcase() {
  const [activeId, setActiveId] = useState(scenarios[0].id)
  const active = scenarios.find((s) => s.id === activeId) ?? scenarios[0]

  return (
    <section className="rx-band-mist relative border-b border-[#0f172a]/8 py-24 sm:py-28">
      <div className="mx-auto max-w-[1240px] px-6 sm:px-10">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.22fr)] lg:items-center">
          {/* Left Copy & Tactile Scenario Picker */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.16 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="rx-eyebrow">
              <span className="size-1.5 rounded-full bg-[#5271ff]" />
              02 · Autonomous Execution
            </span>
            <h2 className="mt-4 font-display text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#0f172a] sm:text-[42px]">
              Agents that{" "}
              <em className="font-serif text-[1.08em] font-normal italic text-[#3b5bdb]">
                execute actions,
              </em>{" "}
              not canned replies.
            </h2>
            <p className="mt-4 text-[15px] leading-[1.65] text-[#475569]">
              Select a live customer scenario to inspect how Resolve X verifies tenant context, runs
              authorized tools, and cites documentation in under two seconds.
            </p>

            <div className="mt-8 space-y-3">
              {scenarios.map((s) => {
                const isSelected = s.id === active.id
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveId(s.id)}
                    onMouseMove={handleSpotlightMove}
                    className={`relative flex w-full cursor-pointer items-center justify-between overflow-hidden rounded-2xl px-5 py-4 text-left transition-all ${isSelected ? "rx-surface-featured" : "rx-surface"
                      }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="agent-active-rail"
                        transition={{ type: "spring", stiffness: 360, damping: 32 }}
                        className="absolute inset-y-3 left-0 w-[3px] rounded-r-full bg-[#5271ff]"
                      />
                    )}
                    <div className="pl-1">
                      <div className="font-display text-[14.5px] font-semibold tracking-[-0.015em] text-[#0f172a]">
                        {s.label}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#64748b]">{s.channel}</div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${isSelected
                        ? "bg-[#5271ff] text-white shadow-[0_4px_12px_-2px_rgba(82,113,255,0.45)]"
                        : "bg-[#eef2fa] text-[#475569] ring-1 ring-[#0f172a]/8"
                        }`}
                    >
                      {s.latency}
                    </span>
                  </button>
                )
              })}
            </div>
          </motion.div>

          {/* Right High-Contrast Obsidian Instrument Console */}
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.16 }}
            transition={{ duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="relative"
          >
            {/* Atmospheric cobalt glow behind console */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-6 rounded-[2rem] opacity-40 blur-3xl"
              style={{
                background:
                  "radial-gradient(circle at 65% 35%, rgba(82, 113, 255, 0.28), transparent 65%)",
              }}
            />

            <div className="rx-obsidian-chassis relative">
              {/* Console Hardware Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-5 py-4 backdrop-blur-md">
                <div className="flex items-center gap-3">
                  <div className="flex size-8 items-center justify-center rounded-lg border border-[#5271ff]/40 bg-[#5271ff]/20 text-[#93c5fd] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]">
                    {active.id === "voice" ? (
                      <PhoneCall className="size-4" />
                    ) : (
                      <Terminal className="size-4" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 font-display text-[13px] font-semibold text-white">
                      <span>Resolve X Agent</span>
                      <span className="text-white/30">·</span>
                      <span className="font-mono text-[11px] font-normal text-[#94a3b8]">
                        {active.channel}
                      </span>
                    </div>
                    <div className="font-mono text-[10.5px] text-[#64748b]">{active.customer}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {active.id === "voice" && (
                    <div
                      className="flex h-4 items-center gap-[2.5px] rounded-full bg-white/[0.06] px-2"
                      aria-hidden="true"
                    >
                      {waveformHeights.map((h, i) => (
                        <motion.span
                          key={i}
                          animate={{ height: [`${h * 0.45}%`, `${h}%`, `${h * 0.5}%`] }}
                          transition={{
                            duration: 0.9,
                            repeat: Infinity,
                            delay: i * 0.1,
                            ease: "easeInOut",
                          }}
                          className="w-[2px] rounded-full bg-[#60a5fa]"
                        />
                      ))}
                    </div>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5271ff]/35 bg-[#5271ff]/15 px-2.5 py-1 font-mono text-[10.5px] font-medium text-[#a5b4fc]">
                    <span className="relative flex size-1.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#60a5fa] opacity-70" />
                      <span className="relative inline-flex size-1.5 rounded-full bg-[#60a5fa]" />
                    </span>
                    AUTONOMOUS
                  </span>
                </div>
              </div>

              {/* Console Body */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={active.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-4 p-5 sm:p-6"
                >
                  {/* Customer Inquiry */}
                  <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                    <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.1em] text-[#64748b]">
                      <span>Customer Inquiry</span>
                      <span className="text-[#94a3b8]">tenant:{active.tenant}</span>
                    </div>
                    <p className="text-[13.5px] leading-[1.6] text-[#e2e8f0]">{active.prompt}</p>
                  </div>

                  {/* Sequentially Animated Tool Calls Trace */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#94a3b8]">
                      <Cpu className="size-3.5 text-[#60a5fa]" />
                      Trace
                    </span>
                    {active.tools.map((tool, idx) => (
                      <motion.span
                        key={tool}
                        initial={{ opacity: 0, scale: 0.94, x: -4 }}
                        animate={{ opacity: 1, scale: 1, x: 0 }}
                        transition={{
                          duration: 0.22,
                          delay: 0.08 + idx * 0.1,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#5271ff]/30 bg-[#5271ff]/14 px-2.5 py-1 font-mono text-[11px] text-[#bfdbfe]"
                      >
                        <span className="size-1.5 rounded-full bg-[#34d399]" />
                        {tool}
                      </motion.span>
                    ))}
                  </div>

                  {/* Verified AI Resolution Output */}
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="rounded-xl border border-[#5271ff]/35 bg-gradient-to-b from-[#5271ff]/[0.14] to-[#1e293b]/[0.55] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#93c5fd]">
                        <Sparkles className="size-3.5" />
                        Verified Resolution
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#10b981]/15 px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#6ee7b7] ring-1 ring-[#10b981]/30">
                        <CheckCircle2 className="size-3" />
                        {active.latency}
                      </span>
                    </div>
                    <p className="text-[13.5px] leading-[1.65] text-[#f1f5f9]">{active.reply}</p>
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 font-mono text-[10.5px] text-[#94a3b8]">
                      <span>{active.citation}</span>
                      <span className="inline-flex items-center gap-1 text-[#cbd5e1]">
                        <Lock className="size-3 text-[#60a5fa]" />
                        Tenant isolated
                      </span>
                    </div>
                  </motion.div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}

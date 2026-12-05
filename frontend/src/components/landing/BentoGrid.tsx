import { useState, type ReactNode } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { CheckCircle2, Command, ShieldCheck, Sparkles } from "lucide-react"
import { handleSpotlightMove } from "@/components/landing/MotionPrimitives"
import { CountUpText } from "@/lib/useCountUp"
import "./bento-grid.css"
import "./badge.css"

type QueueFilter = "All" | "AI Resolved" | "Active" | "Escalated"

const queues: Array<{
  id: string
  name: string
  channel: string
  status: Exclude<QueueFilter, "All">
  tone: string
  sla: string
}> = [
  {
    id: "RX-4821",
    name: "Enterprise SAML & SSO metadata",
    channel: "Email",
    status: "AI Resolved",
    tone: "green",
    sla: "12s",
  },
  {
    id: "RX-4820",
    name: "Voice AI after-hours webhook triage",
    channel: "Voice AI",
    status: "Active",
    tone: "blue",
    sla: "09s",
  },
  {
    id: "RX-4819",
    name: "Enterprise billing seat expansion",
    channel: "Live Chat",
    status: "Escalated",
    tone: "",
    sla: "2m",
  },
]

const initialGuardrails = [
  { id: "tenant", name: "Tenant isolation", detail: "Strict VPC & row scope", on: true },
  { id: "pii", name: "PII auto-redaction", detail: "Tokens scrubbed pre-LLM", on: true },
  { id: "audit", name: "Immutable audit log", detail: "Signed JSONL ledger", on: true },
]

const weeks = [
  { label: "W1", pct: 46, value: "91.2%" },
  { label: "W2", pct: 60, value: "92.8%" },
  { label: "W3", pct: 54, value: "92.1%" },
  { label: "W4", pct: 74, value: "94.9%" },
  { label: "W5", pct: 68, value: "94.1%" },
  { label: "W6", pct: 86, value: "96.8%" },
  { label: "W7", pct: 100, value: "98.2%" },
]

const shortcutActions = [
  { keys: ["⌘", "K"], command: "Cite verified doc [KB-108]" },
  { keys: ["⌘", "E"], command: "Escalate to Tier-2 specialist" },
  { keys: ["⌘", "↵"], command: "Approve & resolve within SLA" },
]

const citations = [
  { code: "KB-108", title: "SAML & Tenant RBAC", score: "99.1%" },
  { code: "KB-094", title: "Webhook v3 Signatures", score: "97.8%" },
  { code: "SOC2-§4", title: "Data Residency Spec", score: "98.6%" },
]

interface CardProps {
  wide?: boolean
  art: ReactNode
  artClass?: string
  title: string
  index: number
  children: ReactNode
}

function Card({ wide, art, artClass = "", title, index, children }: CardProps) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.52, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      onMouseMove={handleSpotlightMove}
      className={"dh-bento-card dh-bgrid-card" + (wide ? " dh-bgrid-card--wide" : "")}
    >
      <div className={"dh-bgrid-art " + artClass}>{art}</div>
      <h3>{title}</h3>
      <p>{children}</p>
    </motion.article>
  )
}

export function BentoGrid() {
  const [queueFilter, setQueueFilter] = useState<QueueFilter>("All")
  const [guardrails, setGuardrails] = useState(initialGuardrails)
  const [hoveredWeek, setHoveredWeek] = useState<number | null>(null)
  const [shortcutIdx, setShortcutIdx] = useState(0)
  const [activeCite, setActiveCite] = useState(0)

  const filteredQueues =
    queueFilter === "All" ? queues : queues.filter((q) => q.status === queueFilter)

  const toggleGuardrail = (id: string) => {
    setGuardrails((prev) => prev.map((g) => (g.id === id ? { ...g, on: !g.on } : g)))
  }

  const allGuardrailsOn = guardrails.every((g) => g.on)
  const activeWeek = hoveredWeek !== null ? weeks[hoveredWeek] : weeks[weeks.length - 1]
  const activeShortcut = shortcutActions[shortcutIdx]

  return (
    <section id="product" className="dh-bgrid rx-band-atmosphere">
      <div className="rx-grid-hairlines pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
      <div className="dh-bgrid-inner">
        <div className="dh-bgrid-head">
          <div className="max-w-[580px]">
            <span className="rx-eyebrow">
              <span className="size-1.5 rounded-full bg-[#5271ff]" />
              01 · Core Architecture
            </span>
            <h2 className="mt-4 font-display text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#0f172a] sm:text-[42px]">
              Everything in{" "}
              <em className="font-serif text-[1.08em] font-normal italic text-[#3b5bdb]">
                its place.
              </em>
            </h2>
          </div>
          <p className="max-w-[380px] text-[15px] leading-[1.65] text-[#475569]">
            Five core primitives orchestrated inside one calm, tenant-isolated workspace — built
            for zero dropped context.
          </p>
        </div>

        <div className="dh-bgrid-grid">
          {/* Card 1: Wide Unified Queue */}
          <Card
            wide
            index={0}
            title="One queue for every channel"
            art={
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg border border-[#0f172a]/8 bg-[#eef2fa] p-1">
                    {(["All", "AI Resolved", "Active", "Escalated"] as QueueFilter[]).map(
                      (tab) => {
                        const active = queueFilter === tab
                        return (
                          <button
                            key={tab}
                            type="button"
                            onClick={() => setQueueFilter(tab)}
                            className={`relative cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                              active ? "text-[#0f172a]" : "text-[#64748b] hover:text-[#0f172a]"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="bento-queue-tab"
                                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                                className="absolute inset-0 rounded-md bg-white shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                              />
                            )}
                            <span className="relative z-10">{tab}</span>
                          </button>
                        )
                      },
                    )}
                  </div>
                  <span className="hidden items-center gap-1.5 font-mono text-[10.5px] text-[#5271ff] sm:inline-flex">
                    <span className="relative flex size-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#5271ff] opacity-55" />
                      <span className="relative inline-flex size-2 rounded-full bg-[#5271ff]" />
                    </span>
                    LIVE ROUTING
                  </span>
                </div>

                <div className="rx-well">
                  <ul className="dh-bgrid-rows">
                    <AnimatePresence mode="popLayout">
                      {filteredQueues.map((item) => (
                        <motion.li
                          layout
                          key={item.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.22 }}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="hidden font-mono text-[10.5px] text-[#94a3b8] sm:inline">
                              {item.id}
                            </span>
                            <span className="truncate font-medium text-[#0f172a]">{item.name}</span>
                            <span className="hidden rounded bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-[#64748b] ring-1 ring-[#0f172a]/6 md:inline">
                              {item.channel}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2.5">
                            <span className={"dh-badge" + (item.tone ? " dh-badge--" + item.tone : "")}>
                              {item.status}
                            </span>
                            <span className="w-7 text-right font-mono text-[10.5px] text-[#64748b]">
                              {item.sla}
                            </span>
                          </div>
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                </div>
              </div>
            }
          >
            See what AI resolved, what is active on Voice AI, and what needs a specialist.
          </Card>

          {/* Card 2: Interactive Multi-Tenant Guardrails */}
          <Card
            index={1}
            title="Isolated by default"
            art={
              <div className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.06em] text-[#475569]">
                    <ShieldCheck className="size-3.5 text-[#5271ff]" />
                    {allGuardrailsOn ? "STRICT ENFORCED" : "CUSTOM POLICY"}
                  </span>
                  <span className="font-mono text-[10px] text-[#94a3b8]">AES-256</span>
                </div>
                <div className="rx-well">
                  <ul className="dh-bgrid-rows">
                    {guardrails.map((rule) => (
                      <li key={rule.id}>
                        <div className="min-w-0">
                          <div className="truncate text-[12.5px] font-medium text-[#0f172a]">
                            {rule.name}
                          </div>
                          <div className="truncate font-mono text-[10px] text-[#64748b]">
                            {rule.detail}
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={rule.on}
                          aria-label={`Toggle ${rule.name}`}
                          onClick={() => toggleGuardrail(rule.id)}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 ${
                            rule.on
                              ? "bg-[#5271ff] shadow-[inset_0_1px_2px_rgba(0,0,0,0.2)]"
                              : "bg-[#cbd5e1] shadow-[inset_0_1px_2px_rgba(15,23,42,0.12)]"
                          }`}
                        >
                          <motion.span
                            layout
                            transition={{ type: "spring", stiffness: 500, damping: 32 }}
                            className={`size-4 rounded-full bg-white shadow-[0_1px_3px_rgba(15,23,42,0.25)] ${
                              rule.on ? "ml-auto" : "ml-0"
                            }`}
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            }
          >
            Strict workspace boundaries and PII redaction across every tenant.
          </Card>

          {/* Card 3: Animated SLA Bar Chart */}
          <Card
            index={2}
            title="Resolved within SLA"
            artClass="dh-bgrid-art--figure"
            art={
              <>
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#64748b]">
                      {activeWeek.label} SLA Attainment
                    </div>
                    <strong className="mt-1 block font-display text-[36px] font-bold leading-none tracking-[-0.04em] text-[#0f172a] tabular-nums">
                      {hoveredWeek !== null ? (
                        activeWeek.value
                      ) : (
                        <>
                          <CountUpText value={98} />
                          .2%
                        </>
                      )}
                    </strong>
                  </div>
                  <span className="rounded-full bg-[#e2f4e6] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#1c7a3a] ring-1 ring-[#1c7a3a]/15">
                    +7.2%
                  </span>
                </div>
                <div className="rx-well p-3">
                  <div className="dh-bgrid-bars" aria-label="7-week SLA trend">
                    {weeks.map((week, index) => {
                      const isLast = index === weeks.length - 1
                      const isHovered = hoveredWeek === index
                      return (
                        <motion.button
                          key={week.label}
                          type="button"
                          onMouseEnter={() => setHoveredWeek(index)}
                          onMouseLeave={() => setHoveredWeek(null)}
                          onFocus={() => setHoveredWeek(index)}
                          onBlur={() => setHoveredWeek(null)}
                          aria-label={`${week.label}: ${week.value}`}
                          initial={{ scaleY: 0 }}
                          whileInView={{ scaleY: 1 }}
                          viewport={{ once: true, amount: 0.4 }}
                          transition={{
                            duration: 0.55,
                            delay: 0.1 + index * 0.055,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          style={{ height: `${week.pct}%`, transformOrigin: "bottom" }}
                          className={`flex-1 cursor-pointer rounded-[5px] transition-colors duration-150 ${
                            isLast || isHovered
                              ? "bg-gradient-to-t from-[#3b5bdb] to-[#6382ff] shadow-[0_4px_12px_-2px_rgba(82,113,255,0.45)]"
                              : "bg-[#d5def0] hover:bg-[#a9bbf0]"
                          }`}
                        />
                      )
                    })}
                  </div>
                </div>
              </>
            }
          >
            Up from 91% last month across every enterprise SLA tier.
          </Card>

          {/* Card 4: Tactile Mechanical Shortcut Keys */}
          <Card
            index={3}
            title="A key for everything"
            art={
              <div className="flex flex-col items-center gap-4">
                <div className="dh-bgrid-keys">
                  {activeShortcut.keys.map((keyLabel) => (
                    <motion.button
                      key={keyLabel}
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ y: 2 }}
                      onClick={() => setShortcutIdx((i) => (i + 1) % shortcutActions.length)}
                      className="dh-bgrid-keycap"
                      title="Click to preview command"
                    >
                      {keyLabel}
                    </motion.button>
                  ))}
                </div>
                <AnimatePresence mode="wait">
                  <motion.button
                    key={activeShortcut.command}
                    type="button"
                    onClick={() => setShortcutIdx((i) => (i + 1) % shortcutActions.length)}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#0f172a]/8 bg-[#eef2fa] px-3 py-1 font-mono text-[11px] text-[#334155] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-colors hover:border-[#5271ff]/35 hover:text-[#2563eb]"
                  >
                    <Command className="size-3 text-[#5271ff]" />
                    {activeShortcut.command}
                  </motion.button>
                </AnimatePresence>
              </div>
            }
          >
            Triage, cite a doc, and resolve without leaving the keyboard.
          </Card>

          {/* Card 5: Grounded Knowledge Base with Dither Bleed */}
          <Card
            index={4}
            title="Grounded in your docs"
            artClass="dh-bgrid-art--bleed"
            art={
              <div className="relative overflow-hidden">
                <div className="dh-bgrid-dither" aria-hidden="true" />
                <div className="relative -mt-12 px-5 pb-1">
                  <div className="rounded-xl border border-[#0f172a]/8 bg-white/92 p-3 shadow-[0_8px_20px_-10px_rgba(15,23,42,0.16)] backdrop-blur-md">
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="inline-flex items-center gap-1 font-mono text-[#3b5bdb]">
                        <Sparkles className="size-3" />
                        {citations[activeCite].code}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[#1c7a3a]">
                        <CheckCircle2 className="size-3" />
                        {citations[activeCite].score}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-[12px] font-medium text-[#0f172a]">
                      {citations[activeCite].title}
                    </div>
                    <div className="mt-2 flex gap-1.5">
                      {citations.map((c, idx) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => setActiveCite(idx)}
                          className={`cursor-pointer rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                            activeCite === idx
                              ? "bg-[#5271ff] text-white"
                              : "bg-[#eef2fa] text-[#64748b] hover:text-[#0f172a]"
                          }`}
                        >
                          [{c.code}]
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            }
          >
            Every AI answer links directly to your verified knowledge base.
          </Card>
        </div>
      </div>
    </section>
  )
}

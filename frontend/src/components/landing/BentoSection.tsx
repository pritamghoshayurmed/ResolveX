import { useState } from "react"
import { motion } from "framer-motion"
import {
  BookOpen,
  CheckCircle2,
  GitBranch,
  Lock,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
} from "lucide-react"

type ChannelFilter = "All" | "Chat" | "Voice AI" | "Email" | "WhatsApp"

const queueRows: Array<{
  id: string
  subject: string
  tenant: string
  channel: Exclude<ChannelFilter, "All">
  status: string
  sla: string
}> = [
  {
    id: "RX-4821",
    subject: "SSO SAML metadata rotation",
    tenant: "Northbeam",
    channel: "Email",
    status: "AI Resolved",
    sla: "12s",
  },
  {
    id: "RX-4820",
    subject: "Enterprise seat expansion (40 → 120)",
    tenant: "Finledger",
    channel: "Chat",
    status: "Escalated",
    sla: "2m",
  },
  {
    id: "RX-4819",
    subject: "Webhook signature verification 401",
    tenant: "Harbor",
    channel: "Voice AI",
    status: "AI Resolved",
    sla: "18s",
  },
  {
    id: "RX-4818",
    subject: "Order #88412 customs invoice PDF",
    tenant: "Vanguard",
    channel: "WhatsApp",
    status: "AI Resolved",
    sla: "9s",
  },
]

const auditRows = [
  { id: "AUD-912", event: "Workspace RBAC policy updated", actor: "M. Vance", status: "Verified" },
  { id: "AUD-911", event: "PII redaction enforced on Voice #304", actor: "Guardrail", status: "Enforced" },
  { id: "AUD-910", event: "SAML SSO session · EU-West tenant", actor: "Okta", status: "Verified" },
]

const kbSources = [
  { id: "KB-108", title: "Multi-tenant RBAC & workspace roles", match: "99.1%" },
  { id: "KB-094", title: "Rate limits & retry backoff policy", match: "97.8%" },
  { id: "KB-087", title: "HIPAA & GDPR data residency FAQ", match: "96.4%" },
]

export function BentoSection() {
  const [channel, setChannel] = useState<ChannelFilter>("All")
  const [strictGuardrails, setStrictGuardrails] = useState(true)
  const [selectedKb, setSelectedKb] = useState(kbSources[0].id)

  const filteredRows =
    channel === "All" ? queueRows : queueRows.filter((r) => r.channel === channel)

  return (
    <section id="product" className="border-b border-[#e2e8f0] bg-[#f8f9fc] py-20 sm:py-24">
      <div className="mx-auto max-w-[1240px] px-6 sm:px-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-[580px]">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#5271ff]">
              The Platform
            </span>
            <h2 className="mt-3 text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#0f172a] sm:text-[40px]">
              Built for support teams that cannot afford dropped context.
            </h2>
          </div>
          <p className="max-w-[360px] text-[14.5px] leading-[1.6] text-[#64748b]">
            Every surface in Resolve X is engineered to turn fragmented customer threads into
            auditable, SLA-backed resolutions.
          </p>
        </div>

        {/* 12-Column Asymmetric Bento Grid */}
        <div className="mt-12 grid gap-5 lg:grid-cols-12">
          {/* CARD 1 (7 cols): Unified Multi-Channel Queue */}
          <div className="dh-bento-card flex flex-col justify-between p-6 sm:p-7 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-[#eff4ff] text-[#5271ff]">
                    <MessagesSquare className="size-4" />
                  </div>
                  <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[#0f172a]">
                    Unified Multi-Channel Queue
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eff4ff] px-2.5 py-0.5 text-[11px] font-medium text-[#5271ff]">
                  <span className="size-1.5 rounded-full bg-[#5271ff]" />
                  Live Routing
                </span>
              </div>
              <p className="mt-2.5 max-w-[500px] text-[13.5px] leading-[1.55] text-[#64748b]">
                Filter chat, inbound Voice AI transcripts, email, and WhatsApp in one prioritized
                queue with real-time SLA timers.
              </p>

              {/* Channel Filter Pills */}
              <div className="mt-5 flex flex-wrap gap-1.5">
                {(["All", "Chat", "Voice AI", "Email", "WhatsApp"] as ChannelFilter[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setChannel(item)}
                    className={`cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      channel === item
                        ? "bg-[#0f172a] text-white"
                        : "bg-[#f1f5f9] text-[#475569] hover:bg-[#e2e8f0] hover:text-[#0f172a]"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Queue Table */}
            <div className="mt-5 overflow-hidden rounded-xl border border-[#e2e8f0] bg-[#fafbfe]">
              <div className="divide-y divide-[#e8ebf1]">
                {filteredRows.map((row) => (
                  <motion.div
                    layout
                    key={row.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-[12.5px] transition-colors hover:bg-white"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-[#94a3b8]">{row.id}</span>
                        <span className="truncate font-medium text-[#0f172a]">{row.subject}</span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[#64748b]">
                        <span>{row.tenant}</span>
                        <span>·</span>
                        <span>{row.channel}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                          row.status === "Escalated"
                            ? "bg-[#fef3c7] text-[#b45309]"
                            : "bg-[#eff4ff] text-[#2563eb]"
                        }`}
                      >
                        {row.status}
                      </span>
                      <span className="w-8 text-right font-mono text-[11px] text-[#94a3b8]">
                        {row.sla}
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>

          {/* CARD 2 (5 cols): Autonomous Resolution Pipeline */}
          <div className="dh-bento-card flex flex-col justify-between p-6 sm:p-7 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-[#eff4ff] text-[#5271ff]">
                    <GitBranch className="size-4" />
                  </div>
                  <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[#0f172a]">
                    Autonomous Resolution Flow
                  </h3>
                </div>
                <span className="font-mono text-[11px] text-[#64748b]">&lt; 14s median</span>
              </div>
              <p className="mt-2.5 text-[13.5px] leading-[1.55] text-[#64748b]">
                Every message passes intent classification, KB grounding, and confidence gating
                before touching a human queue.
              </p>
            </div>

            {/* Visual Flow Diagram */}
            <div className="dh-dot-matrix relative mt-5 rounded-xl border border-[#e2e8f0] bg-[#fafbfe] p-4">
              <div className="space-y-2.5">
                {[
                  { step: "01", title: "Intent & Tenant Match", meta: "EU-West · Billing", badge: "99%" },
                  { step: "02", title: "Verified KB Grounding", meta: "2 docs cited", badge: "Grounded" },
                  { step: "03", title: "Confidence Threshold", meta: "Policy >= 0.88", badge: "Passed" },
                ].map((node) => (
                  <div
                    key={node.step}
                    className="flex items-center justify-between rounded-lg border border-[#e2e8f0] bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-[10.5px] font-semibold text-[#5271ff]">
                        {node.step}
                      </span>
                      <div>
                        <div className="text-[12.5px] font-medium text-[#0f172a]">{node.title}</div>
                        <div className="text-[11px] text-[#64748b]">{node.meta}</div>
                      </div>
                    </div>
                    <span className="rounded-md bg-[#eff4ff] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#2563eb]">
                      {node.badge}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* CARD 3 (5 cols): Multi-Tenant Guardrails & Audit */}
          <div className="dh-bento-card flex flex-col justify-between p-6 sm:p-7 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-[#eff4ff] text-[#5271ff]">
                    <ShieldCheck className="size-4" />
                  </div>
                  <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[#0f172a]">
                    Multi-Tenant Guardrails
                  </h3>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={strictGuardrails}
                  onClick={() => setStrictGuardrails((v) => !v)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    strictGuardrails ? "bg-[#5271ff]" : "bg-[#cbd5e1]"
                  }`}
                >
                  <span
                    className={`inline-block size-3.5 transform rounded-full bg-white shadow transition-transform ${
                      strictGuardrails ? "translate-x-4.5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
              <p className="mt-2.5 text-[13.5px] leading-[1.55] text-[#64748b]">
                Strict workspace isolation, automatic PII redaction, and immutable audit trails for
                every AI and human action.
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-[#e2e8f0] bg-[#fafbfe]">
              <div className="flex items-center justify-between border-b border-[#e8ebf1] px-4 py-2.5 text-[11px]">
                <span className="flex items-center gap-1.5 font-mono text-[#64748b]">
                  <Lock className="size-3 text-[#5271ff]" />
                  {strictGuardrails ? "Strict Isolation: ENFORCED" : "Standard Isolation"}
                </span>
                <span className="font-mono text-[#94a3b8]">SOC 2 Type II</span>
              </div>
              <div className="divide-y divide-[#e8ebf1]">
                {auditRows.map((a) => (
                  <div key={a.id} className="flex items-center justify-between px-4 py-2.5 text-[12px]">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[#0f172a]">{a.event}</div>
                      <div className="font-mono text-[10.5px] text-[#94a3b8]">
                        {a.id} · {a.actor}
                      </div>
                    </div>
                    <span className="shrink-0 rounded bg-[#ecfdf5] px-2 py-0.5 text-[10.5px] font-medium text-[#047857]">
                      {a.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* CARD 4 (7 cols): Citation-Backed Knowledge Engine */}
          <div className="dh-bento-card flex flex-col justify-between p-6 sm:p-7 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-[#eff4ff] text-[#5271ff]">
                    <BookOpen className="size-4" />
                  </div>
                  <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[#0f172a]">
                    Citation-Backed Knowledge Engine
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
                  <Sparkles className="size-3 text-[#5271ff]" />
                  Zero hallucination policy
                </span>
              </div>
              <p className="mt-2.5 max-w-[520px] text-[13.5px] leading-[1.55] text-[#64748b]">
                Sync Notion, Help Center docs, and internal runbooks. Every AI-drafted reply links
                directly to the exact verified revision.
              </p>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_1.15fr]">
              {/* Indexed Source Selector */}
              <div className="space-y-2">
                {kbSources.map((src) => {
                  const active = selectedKb === src.id
                  return (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => setSelectedKb(src.id)}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-all ${
                        active
                          ? "border-[#5271ff] bg-[#eff4ff]/60"
                          : "border-[#e2e8f0] bg-[#fafbfe] hover:bg-white"
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-mono text-[10.5px] text-[#5271ff]">{src.id}</div>
                        <div className="truncate text-[12.5px] font-medium text-[#0f172a]">
                          {src.title}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-medium text-[#64748b]">
                        {src.match}
                      </span>
                    </button>
                  )
                })}
              </div>

              {/* Grounded Draft Preview */}
              <div className="flex flex-col justify-between rounded-xl border border-[#e2e8f0] bg-[#fafbfe] p-4">
                <div>
                  <div className="flex items-center justify-between text-[11px] text-[#64748b]">
                    <span className="font-mono">AI DRAFT · CITED</span>
                    <span className="inline-flex items-center gap-1 text-[#047857]">
                      <CheckCircle2 className="size-3" />
                      Verified
                    </span>
                  </div>
                  <p className="mt-2.5 text-[12.5px] leading-[1.6] text-[#334155]">
                    {selectedKb === "KB-108" && (
                      <>
                        Workspace admins can scope API tokens and agent permissions per tenant via{" "}
                        <span className="rounded bg-[#eff4ff] px-1.5 py-0.5 font-mono text-[11px] text-[#2563eb]">
                          [KB-108 §2.1]
                        </span>
                        . Changes take effect immediately with zero session downtime.
                      </>
                    )}
                    {selectedKb === "KB-094" && (
                      <>
                        Enterprise tenants default to 2,400 req/min with exponential jitter backoff
                        documented in{" "}
                        <span className="rounded bg-[#eff4ff] px-1.5 py-0.5 font-mono text-[11px] text-[#2563eb]">
                          [KB-094 §4]
                        </span>
                        . Burst limits can be raised per workspace.
                      </>
                    )}
                    {selectedKb === "KB-087" && (
                      <>
                        EU-West and US-East data planes remain physically isolated at rest and in
                        transit per{" "}
                        <span className="rounded bg-[#eff4ff] px-1.5 py-0.5 font-mono text-[11px] text-[#2563eb]">
                          [KB-087 §1.3]
                        </span>
                        . Audit logs are exportable as signed JSONL.
                      </>
                    )}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#e8ebf1] pt-2.5 font-mono text-[10.5px] text-[#94a3b8]">
                  <span>Synced 4m ago</span>
                  <span>1,240 articles indexed</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

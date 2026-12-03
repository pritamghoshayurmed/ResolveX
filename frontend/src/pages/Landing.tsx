import { useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  MessagesSquare,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react"
import { useAuth } from "@/auth/AuthProvider"
import { LogoMark } from "@/components/layout/Sidebar"
import { HeroEtching } from "@/components/landing/HeroEtching"
import { Dialog, DialogContent } from "@/components/ui/dialog"

const heroPillars = [
  {
    num: "01",
    title: "Triage",
    body: "One unified inbox across chat, voice, email and WhatsApp, from first message to sign-off.",
  },
  {
    num: "02",
    title: "Automate",
    body: "See what AI agents resolved this week and what is escalating, without asking anyone.",
  },
  {
    num: "03",
    title: "Resolve",
    body: "Close tickets within the SLA you promised, with the full audit record to show for it.",
  },
]

const metrics = [
  { value: "78%", label: "Routine tickets resolved autonomously" },
  { value: "< 14s", label: "Median AI first-response time" },
  { value: "4 channels", label: "Chat, Voice AI, Email & WhatsApp" },
  { value: "SOC 2", label: "Tenant-isolated by default" },
]

const capabilities = [
  {
    id: "inbox",
    label: "Unified Inbox",
    icon: MessagesSquare,
    headline: "Every customer thread, one steady queue.",
    description:
      "Route live chat, inbound voice transcripts, email, and WhatsApp into a single prioritized workspace with full account context.",
    bullets: [
      "Automatic intent tagging, priority scoring, and SLA timers",
      "Seamless handoff from AI agent to human specialist with summary",
      "Real-time collision detection across distributed support teams",
    ],
    preview: {
      tag: "Live Queue · Workspace Acme",
      rows: [
        { id: "RX-4821", subject: "SSO SAML metadata rotation", channel: "Email", status: "AI Resolved", time: "12s" },
        { id: "RX-4820", subject: "Enterprise seat expansion (40 → 120)", channel: "Chat", status: "Escalated", time: "2m" },
        { id: "RX-4819", subject: "Webhook signature verification 401", channel: "Voice AI", status: "AI Resolved", time: "18s" },
      ],
    },
  },
  {
    id: "agents",
    label: "Voice & Chat AI",
    icon: Phone,
    headline: "Agents that resolve, not just deflect.",
    description:
      "Deploy specialized AI agents for billing, technical troubleshooting, and onboarding — grounded strictly in your verified documentation.",
    bullets: [
      "Natural low-latency Voice AI with live transcript & sentiment",
      "Configurable confidence thresholds and automatic escalation rules",
      "Tool-calling integrations to check order status or trigger refunds",
    ],
    preview: {
      tag: "Active Agents · 94.2% CSAT",
      rows: [
        { id: "Tier-1 Triage", subject: "Handles account access & billing FAQs", channel: "Chat + WhatsApp", status: "92% Auto", time: "Active" },
        { id: "Voice Concierge", subject: "Inbound support & callback scheduling", channel: "Voice AI", status: "81% Auto", time: "Active" },
        { id: "API Specialist", subject: "SDK & webhook debugging assistant", channel: "Email + Chat", status: "74% Auto", time: "Active" },
      ],
    },
  },
  {
    id: "kb",
    label: "Knowledge Base",
    icon: BookOpen,
    headline: "Every answer cited, versioned, and auditable.",
    description:
      "Sync help center articles, Notion docs, and internal runbooks. Resolve X indexes every revision so AI responses never drift.",
    bullets: [
      "Inline source citations on every AI-drafted reply",
      "Automatic gap detection when customers ask undocumented questions",
      "Draft-to-publish review workflow for support leads",
    ],
    preview: {
      tag: "Knowledge Sync · 1,240 Articles",
      rows: [
        { id: "KB-108", subject: "Multi-tenant RBAC & workspace roles", channel: "Synced", status: "100% Cited", time: "4m ago" },
        { id: "KB-094", subject: "Rate limits & retry backoff policy", channel: "Synced", status: "98% Cited", time: "1h ago" },
        { id: "KB-087", subject: "HIPAA & GDPR data residency FAQ", channel: "Draft", status: "In Review", time: "Today" },
      ],
    },
  },
  {
    id: "security",
    label: "Multi-Tenant Guardrails",
    icon: ShieldCheck,
    headline: "Tenanted by design. Isolated by default.",
    description:
      "Built for B2B teams managing multiple brands, regions, or enterprise customers with strict data boundaries and granular RBAC.",
    bullets: [
      "Strict workspace-level data isolation and encryption at rest",
      "Role-based permissions for Admins, Leads, and Support Agents",
      "Immutable audit logs for every ticket action and AI decision",
    ],
    preview: {
      tag: "Audit Trail · Zero Cross-Tenant Leakage",
      rows: [
        { id: "AUD-912", subject: "Workspace policy updated by M. Vance", channel: "RBAC", status: "Verified", time: "Just now" },
        { id: "AUD-911", subject: "PII redaction rule applied to Voice #304", channel: "Guardrail", status: "Enforced", time: "6m ago" },
        { id: "AUD-910", subject: "SAML SSO login — EU-West tenant", channel: "Auth", status: "Verified", time: "19m ago" },
      ],
    },
  },
]

const plans = [
  {
    name: "Starter",
    price: "$79",
    period: "/month",
    description: "For growing B2B teams centralizing chat, email, and AI triage.",
    features: [
      "Up to 5 team seats included",
      "2,500 AI-assisted resolutions / mo",
      "Chat & Email unified inbox",
      "Knowledge base sync (up to 500 docs)",
    ],
    cta: "Start free trial",
    highlighted: false,
  },
  {
    name: "Growth",
    price: "$249",
    period: "/month",
    description: "For scaling support orgs automating across voice, chat, and WhatsApp.",
    features: [
      "Up to 25 team seats included",
      "15,000 AI-assisted resolutions / mo",
      "Voice AI, WhatsApp, Chat & Email",
      "Custom escalation rules & SLA tracking",
    ],
    cta: "Start free trial",
    highlighted: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    description: "Multi-tenant isolation, dedicated guardrails, and custom SLAs.",
    features: [
      "Unlimited seats & multi-workspace isolation",
      "SAML SSO, SCIM & granular RBAC",
      "Dedicated Voice AI concurrency",
      "Immutable audit exports & data residency",
    ],
    cta: "Book a demo",
    highlighted: false,
  },
]

export function Landing() {
  const { status } = useAuth()
  const [activeCapId, setActiveCapId] = useState(capabilities[0].id)
  const [demoOpen, setDemoOpen] = useState(false)
  const [demoSubmitted, setDemoSubmitted] = useState(false)
  const [demoEmail, setDemoEmail] = useState("")
  const [demoCompany, setDemoCompany] = useState("")

  const activeCap = capabilities.find((c) => c.id === activeCapId) ?? capabilities[0]

  const handleDemoSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!demoEmail.trim()) return
    setDemoSubmitted(true)
  }

  const resetDemoModal = (open: boolean) => {
    setDemoOpen(open)
    if (!open) {
      setTimeout(() => {
        setDemoSubmitted(false)
        setDemoEmail("")
        setDemoCompany("")
      }, 200)
    }
  }

  return (
    <div className="min-h-dvh bg-[#fafaf9] text-[#0f172a] selection:bg-[#2563eb]/15 selection:text-[#1d4ed8]">
      {/* ================================================================
          HERO + TOP NAV (Etching Reference Aesthetic)
         ================================================================ */}
      <section className="relative overflow-hidden border-b border-[#e5e7eb]">
        {/* Subtle printed stipple / dot texture across hero canvas */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.45]"
          style={{
            backgroundImage: "radial-gradient(#cbd5e1 0.75px, transparent 0.75px)",
            backgroundSize: "14px 14px",
          }}
        />

        {/* Top Navigation */}
        <header className="relative z-20 mx-auto flex max-w-[1240px] items-center justify-between px-6 py-6 sm:px-10">
          <div className="flex items-center gap-10">
            <Link to="/" className="flex items-center gap-2.5 focus-visible:outline-none">
              <LogoMark className="size-6" />
              <span className="text-[17px] font-bold tracking-[-0.025em] text-[#0f172a]">
                Resolve X
              </span>
            </Link>

            <nav className="hidden items-center gap-7 text-[13.5px] font-medium text-[#475569] md:flex">
              <a href="#product" className="transition-colors hover:text-[#0f172a]">
                Product
              </a>
              <a href="#customers" className="transition-colors hover:text-[#0f172a]">
                Customers
              </a>
              <a href="#pricing" className="transition-colors hover:text-[#0f172a]">
                Pricing
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-5">
            {status === "authenticated" ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#0f172a] transition-colors hover:text-[#2563eb]"
              >
                Dashboard
                <ArrowRight className="size-3.5" />
              </Link>
            ) : (
              <Link
                to="/login"
                className="text-[13.5px] font-medium text-[#334155] transition-colors hover:text-[#0f172a]"
              >
                Sign in
              </Link>
            )}
          </div>
        </header>

        {/* Hero Content Area */}
        <div className="relative mx-auto max-w-[1240px] px-6 pt-10 sm:px-10 lg:pt-16">
          <div className="relative z-10 max-w-[540px] pb-16 lg:pb-24">
            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="text-[42px] font-medium leading-[1.03] tracking-[-0.035em] sm:text-[56px] lg:text-[64px]"
            >
              <span className="text-[#94a3b8]">Guide every</span>
              <br />
              <span className="text-[#94a3b8]">customer</span>{" "}
              <span className="text-[#0f172a]">to a</span>
              <br />
              <span className="text-[#0f172a]">fast resolution.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="mt-6 max-w-[400px] text-[15.5px] leading-[1.6] text-[#475569]"
            >
              Resolve X keeps conversations, AI agents and escalation queues in one steady view, so
              every customer request arrives where it should.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className="mt-8 flex flex-wrap items-center gap-6"
            >
              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg bg-[#111827] px-5 text-[13.5px] font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.12)] transition-colors hover:bg-[#1e293b]"
              >
                Book a demo
              </button>
              <a
                href="#product"
                className="text-[13.5px] font-medium text-[#334155] transition-colors hover:text-[#0f172a]"
              >
                See how it works
              </a>
            </motion.div>
          </div>

          {/* Etching Illustration — Anchored Bottom-Right on Desktop */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none relative mx-auto -mt-8 w-full max-w-[500px] mix-blend-multiply lg:absolute lg:bottom-0 lg:right-0 lg:mt-0 lg:w-[52%] lg:max-w-[620px]"
          >
            <HeroEtching className="h-auto w-full" />
          </motion.div>
        </div>

        {/* Integrated 3-Column Feature Strip at Base of Hero Fold */}
        <div className="relative z-10 border-t border-[#e5e7eb] bg-white/95 backdrop-blur-[2px] lg:bg-transparent lg:backdrop-blur-none">
          <div className="mx-auto max-w-[1240px] lg:grid lg:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)]">
            <div className="grid divide-y divide-[#e5e7eb] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:border-r lg:border-[#e5e7eb]">
              {heroPillars.map((item) => (
                <div key={item.num} className="px-6 py-7 sm:px-7 sm:py-8">
                  <span className="block font-mono text-[11px] tracking-[0.06em] text-[#94a3b8]">
                    {item.num}
                  </span>
                  <h2 className="mt-4 text-[15px] font-semibold tracking-[-0.01em] text-[#0f172a]">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-[13px] leading-[1.55] text-[#64748b]">{item.body}</p>
                </div>
              ))}
            </div>
            {/* Right spacer on desktop so the etching's rocky cliff base sits cleanly beside the 3 columns */}
            <div className="hidden lg:block" />
          </div>
        </div>
      </section>

      {/* ================================================================
          METRICS BAR
         ================================================================ */}
      <section className="border-b border-[#e5e7eb] bg-white">
        <div className="mx-auto grid max-w-[1240px] grid-cols-2 divide-y divide-[#e5e7eb] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          {metrics.map((m) => (
            <div key={m.label} className="px-6 py-8 sm:px-8">
              <div className="text-[28px] font-semibold tracking-[-0.03em] text-[#0f172a] tabular-nums">
                {m.value}
              </div>
              <div className="mt-1.5 text-[12.5px] leading-snug text-[#64748b]">{m.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ================================================================
          PRODUCT CAPABILITIES (Interactive Switcher)
         ================================================================ */}
      <section id="product" className="border-b border-[#e5e7eb] bg-[#fafaf9] py-20 sm:py-24">
        <div className="mx-auto max-w-[1240px] px-6 sm:px-10">
          <div className="max-w-[540px]">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#2563eb]">
              The Platform
            </span>
            <h2 className="mt-3 text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-[#0f172a] sm:text-[38px]">
              Built for support teams that cannot afford dropped context.
            </h2>
          </div>

          {/* Interactive Pillar Tabs */}
          <div className="mt-10 flex flex-wrap gap-2 border-b border-[#e5e7eb] pb-4">
            {capabilities.map((cap) => {
              const Icon = cap.icon
              const active = cap.id === activeCap.id
              return (
                <button
                  key={cap.id}
                  type="button"
                  onClick={() => setActiveCapId(cap.id)}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-medium transition-colors ${
                    active
                      ? "bg-[#111827] text-white"
                      : "bg-white text-[#475569] ring-1 ring-[#e2e8f0] hover:text-[#0f172a]"
                  }`}
                >
                  <Icon className="size-3.5" />
                  {cap.label}
                </button>
              )
            })}
          </div>

          {/* Active Capability Panel */}
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center">
            <div>
              <h3 className="text-[24px] font-medium tracking-[-0.02em] text-[#0f172a]">
                {activeCap.headline}
              </h3>
              <p className="mt-3 text-[15px] leading-[1.6] text-[#475569]">
                {activeCap.description}
              </p>
              <ul className="mt-6 space-y-3">
                {activeCap.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-2.5 text-[13.5px] text-[#334155]">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#2563eb]" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#2563eb] hover:text-[#1d4ed8]"
                >
                  Explore {activeCap.label.toLowerCase()} in a workspace
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>

            {/* Architectural Live Preview Card */}
            <div className="rounded-xl border border-[#e2e8f0] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between border-b border-[#e8ebf1] px-5 py-3.5">
                <span className="font-mono text-[11px] font-medium text-[#64748b]">
                  {activeCap.preview.tag}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eff6ff] px-2.5 py-0.5 text-[11px] font-medium text-[#2563eb]">
                  <span className="size-1.5 rounded-full bg-[#2563eb]" />
                  Live
                </span>
              </div>
              <div className="divide-y divide-[#f1f5f9]">
                {activeCap.preview.rows.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-4 px-5 py-4 text-[13px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-[11.5px] text-[#94a3b8]">{row.id}</span>
                        <span className="truncate font-medium text-[#0f172a]">{row.subject}</span>
                      </div>
                      <div className="mt-1 text-[12px] text-[#64748b]">{row.channel}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[11.5px] font-medium ${
                          row.status === "Escalated" || row.status === "In Review"
                            ? "bg-[#fef3c7] text-[#b45309]"
                            : "bg-[#eff6ff] text-[#2563eb]"
                        }`}
                      >
                        {row.status}
                      </span>
                      <div className="mt-1 font-mono text-[11px] text-[#94a3b8]">{row.time}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          CUSTOMERS / SOCIAL PROOF
         ================================================================ */}
      <section id="customers" className="border-b border-[#e5e7eb] bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-[1240px] px-6 sm:px-10">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#2563eb]">
                Customer Story
              </span>
              <blockquote className="mt-4 text-[24px] font-medium leading-[1.32] tracking-[-0.02em] text-[#0f172a] sm:text-[28px]">
                “Before Resolve X, our support engineers spent half their week chasing context
                across Slack, email, and voice logs. Now 76% of tier-1 requests close before a
                human ever opens the queue.”
              </blockquote>
              <div className="mt-6 flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-full bg-[#eff6ff] text-[12px] font-semibold text-[#2563eb]">
                  EK
                </div>
                <div>
                  <div className="text-[13.5px] font-semibold text-[#0f172a]">Elena Kovács</div>
                  <div className="text-[12.5px] text-[#64748b]">
                    VP of Customer Operations, Northbeam Cloud
                  </div>
                </div>
              </div>
            </div>

            <div className="grid divide-y divide-[#e5e7eb] rounded-xl border border-[#e5e7eb] bg-[#fafaf9]">
              <div className="p-6">
                <div className="font-mono text-[11px] text-[#94a3b8]">NORTHBEAM CLOUD</div>
                <div className="mt-1.5 text-[15px] font-semibold text-[#0f172a]">
                  3.4× faster median resolution across 18 enterprise tenants
                </div>
              </div>
              <div className="p-6">
                <div className="font-mono text-[11px] text-[#94a3b8]">FINLEDGER SYSTEMS</div>
                <div className="mt-1.5 text-[15px] font-semibold text-[#0f172a]">
                  Zero SLA breaches during Q4 onboarding surge
                </div>
              </div>
              <div className="p-6">
                <div className="font-mono text-[11px] text-[#94a3b8]">HARBOR HEALTH</div>
                <div className="mt-1.5 text-[15px] font-semibold text-[#0f172a]">
                  96.1% CSAT on Voice AI after-hours triage
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          PRICING
         ================================================================ */}
      <section id="pricing" className="border-b border-[#e5e7eb] bg-[#fafaf9] py-20 sm:py-24">
        <div className="mx-auto max-w-[1240px] px-6 sm:px-10">
          <div className="max-w-[480px]">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#2563eb]">
              Pricing
            </span>
            <h2 className="mt-3 text-[32px] font-medium leading-[1.12] tracking-[-0.03em] text-[#0f172a]">
              Predictable plans for every stage of support.
            </h2>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`flex flex-col justify-between rounded-xl border bg-white p-7 ${
                  plan.highlighted
                    ? "border-[#2563eb] ring-1 ring-[#2563eb]/20"
                    : "border-[#e5e7eb]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[16px] font-semibold text-[#0f172a]">{plan.name}</h3>
                    {plan.highlighted && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#eff6ff] px-2.5 py-0.5 text-[11px] font-medium text-[#2563eb]">
                        <Sparkles className="size-3" />
                        Most popular
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-[34px] font-semibold tracking-[-0.03em] text-[#0f172a]">
                      {plan.price}
                    </span>
                    {plan.period && (
                      <span className="text-[13px] text-[#64748b]">{plan.period}</span>
                    )}
                  </div>
                  <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#64748b]">
                    {plan.description}
                  </p>

                  <ul className="mt-6 space-y-2.5 border-t border-[#f1f5f9] pt-6">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-[13px] text-[#334155]">
                        <Check className="mt-0.5 size-4 shrink-0 text-[#2563eb]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  {plan.cta === "Book a demo" ? (
                    <button
                      type="button"
                      onClick={() => setDemoOpen(true)}
                      className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[13.5px] font-medium text-[#0f172a] transition-colors hover:bg-[#f8fafc]"
                    >
                      Book a demo
                    </button>
                  ) : (
                    <Link
                      to="/signup"
                      className={`inline-flex h-10 w-full items-center justify-center rounded-lg text-[13.5px] font-medium transition-colors ${
                        plan.highlighted
                          ? "bg-[#2563eb] text-white hover:bg-[#1d4ed8]"
                          : "bg-[#111827] text-white hover:bg-[#1e293b]"
                      }`}
                    >
                      {plan.cta}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================
          FINAL CTA & MINIMAL FOOTER
         ================================================================ */}
      <footer className="bg-white">
        <div className="mx-auto max-w-[1240px] px-6 py-16 sm:px-10">
          <div className="flex flex-col items-start justify-between gap-8 border-b border-[#e5e7eb] pb-14 md:flex-row md:items-center">
            <div>
              <h2 className="text-[28px] font-medium tracking-[-0.03em] text-[#0f172a]">
                Ready to bring clarity to your support queue?
              </h2>
              <p className="mt-2 text-[14.5px] text-[#64748b]">
                Launch a dedicated Resolve X workspace in under two minutes.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-lg bg-[#111827] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#1e293b]"
              >
                Book a demo
              </button>
              <Link
                to="/signup"
                className="inline-flex h-10 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white px-5 text-[13.5px] font-medium text-[#334155] transition-colors hover:bg-[#f8fafc]"
              >
                Create workspace
              </Link>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-4 text-[12.5px] text-[#64748b] sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <LogoMark className="size-4" />
              <span className="font-semibold text-[#0f172a]">Resolve X</span>
              <span>·</span>
              <span>Multi-tenant B2B AI customer support</span>
            </div>
            <div className="flex items-center gap-6">
              <a href="#product" className="hover:text-[#0f172a]">
                Product
              </a>
              <a href="#customers" className="hover:text-[#0f172a]">
                Customers
              </a>
              <a href="#pricing" className="hover:text-[#0f172a]">
                Pricing
              </a>
              <Link to="/login" className="hover:text-[#0f172a]">
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* ================================================================
          BOOK A DEMO DIALOG
         ================================================================ */}
      <Dialog open={demoOpen} onOpenChange={resetDemoModal}>
        <DialogContent
          title={demoSubmitted ? "Demo request received" : "Book a Resolve X demo"}
          description={
            demoSubmitted
              ? "Our solutions team will reach out within one business day with a tailored walkthrough."
              : "See how Resolve X unifies your channels, AI agents, and tenant guardrails."
          }
        >
          {demoSubmitted ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3 rounded-xl border border-[#dbeafe] bg-[#eff6ff] p-4 text-[13.5px] text-[#1e40af]">
                <CheckCircle2 className="size-5 shrink-0 text-[#2563eb]" />
                <span>
                  Confirmation sent to <strong className="font-semibold">{demoEmail}</strong>.
                </span>
              </div>
              <button
                type="button"
                onClick={() => resetDemoModal(false)}
                className="inline-flex h-9.5 w-full cursor-pointer items-center justify-center rounded-lg bg-[#111827] text-[13.5px] font-medium text-white hover:bg-[#1e293b]"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleDemoSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">
                  Work email
                </label>
                <input
                  type="email"
                  required
                  value={demoEmail}
                  onChange={(e) => setDemoEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="h-10 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13.5px] text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#2563eb] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">
                  Company name
                </label>
                <input
                  type="text"
                  value={demoCompany}
                  onChange={(e) => setDemoCompany(e.target.value)}
                  placeholder="Acme Inc."
                  className="h-10 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13.5px] text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#2563eb] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-lg bg-[#111827] text-[13.5px] font-medium text-white transition-colors hover:bg-[#1e293b]"
              >
                Request walkthrough
              </button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

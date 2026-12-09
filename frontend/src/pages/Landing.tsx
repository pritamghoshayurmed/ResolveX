import { useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import { ReactLenis } from "lenis/react"
import "lenis/dist/lenis.css"
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react"
import { useAuth } from "@/auth/AuthProvider"
import { LogoMark } from "@/components/layout/Sidebar"
import { DitherField } from "@/components/landing/DitherField"
import { RimButton } from "@/components/landing/RimButton"
import { BentoGrid } from "@/components/landing/BentoGrid"
import { TrustedMarquee } from "@/components/landing/TrustedMarquee"
import { WorkflowSection } from "@/components/landing/WorkflowSection"
import { AgentShowcase } from "@/components/landing/AgentShowcase"
import { CompareSection } from "@/components/landing/CompareSection"
import { CustomersSection } from "@/components/landing/CustomersSection"
import { Pricing } from "@/components/landing/Pricing"
import {
  LenisController,
  ScrollProgressHairline,
} from "@/components/landing/MotionPrimitives"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import "@/components/landing/landing-primitives.css"

export function Landing() {
  const { status } = useAuth()
  const [demoOpen, setDemoOpen] = useState(false)
  const [demoSubmitted, setDemoSubmitted] = useState(false)
  const [demoEmail, setDemoEmail] = useState("")
  const [demoCompany, setDemoCompany] = useState("")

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
    <ReactLenis
      root
      options={{
        lerp: 0.085,
        duration: 1.25,
        smoothWheel: true,
        wheelMultiplier: 0.95,
      }}
    >
      <LenisController paused={demoOpen} />
      <ScrollProgressHairline />
      <div className="min-h-dvh bg-[#f2f5fb] text-[#0f172a] selection:bg-[#5271ff]/15 selection:text-[#1d4ed8] [--dh-accent:#5271ff] [--dh-bg:#f8f9fc] [--dh-edge:#e2e8f0] [--dh-fg:#0f172a] [--dh-muted:#64748b] [--dh-raised:#ffffff] [--dh-well:#f1f5f9]">
      {/* ================================================================
          HERO + TOP NAV (Dithered Bayer Field Aesthetic)
         ================================================================ */}
      <DitherField className="border-b border-[#e2e8f0]">
        {/* Soft center radial halo so typography stays razor-sharp while dithered clouds frame the canvas */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 64% 56% at 50% 42%, rgba(248, 249, 252, 0.94) 0%, rgba(248, 249, 252, 0.68) 55%, rgba(248, 249, 252, 0) 100%)",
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

          <div className="flex items-center gap-3">
            {status === "authenticated" ? (
              <Link to="/dashboard" className="dh-rim-button" style={{ height: "2.35em", padding: "0 1em", fontSize: "0.8125rem" }}>
                Dashboard
                <ArrowRight className="size-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex h-9 items-center rounded-lg px-3.5 text-[13.5px] font-medium text-[#334155] transition-colors hover:bg-white/70 hover:text-[#0f172a]"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="dh-rim-button hidden sm:inline-flex"
                  style={{ height: "2.35em", padding: "0 1em", fontSize: "0.8125rem" }}
                >
                  Start free trial
                </Link>
              </>
            )}
          </div>
        </header>

        {/* Centered Editorial Hero Content */}
        <div className="relative z-10 mx-auto max-w-[1240px] px-6 pb-20 pt-14 text-center sm:px-10 sm:pb-24 sm:pt-20 lg:pb-28 lg:pt-24">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto mb-7 inline-flex items-center gap-2 rounded-full border border-[#e2e8f0] bg-white/85 px-3.5 py-1 text-[12px] font-medium text-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.03)] backdrop-blur-sm"
          >
            <span className="size-1.5 rounded-full bg-[#5271ff]" />
            Multi-tenant AI customer support
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto max-w-[780px] text-[44px] font-semibold leading-[1.03] tracking-[-0.04em] text-[#0f172a] sm:text-[60px] lg:text-[72px]"
          >
            Guide every customer{" "}
            <span className="text-[#475569]">to a fast resolution.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto mt-6 max-w-[500px] text-[16px] leading-[1.6] text-[#475569] sm:text-[17px]"
          >
            Resolve X keeps conversations, Voice &amp; Chat AI agents, and escalation queues in one
            steady view — so every customer request arrives where it should.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="mt-9 flex flex-wrap items-center justify-center gap-3.5"
          >
            <Link to="/signup" className="dh-rim-button">
              Start free trial
              <ArrowRight aria-hidden="true" />
            </Link>
            <RimButton
              white
              onClick={() =>
                document.getElementById("product")?.scrollIntoView({ behavior: "smooth" })
              }
            >
              See how it works
            </RimButton>
          </motion.div>
        </div>
      </DitherField>

      {/* ================================================================
          TRUSTED ENTERPRISE MARQUEE (Right-to-Left Edge-Faded Stream)
         ================================================================ */}
      <TrustedMarquee />

      {/* ================================================================
          LIGHT-THEME WORKFLOW SHOWCASE (Automations / Activity / Control)
         ================================================================ */}
      <WorkflowSection />

      {/* ================================================================
          BENTO GRID (5-Card Interactive Architecture)
         ================================================================ */}
      <BentoGrid />

      {/* ================================================================
          INTERACTIVE AGENT CONSOLE
         ================================================================ */}
      <AgentShowcase />

      {/* ================================================================
          BEFORE & AFTER COMPARISON
         ================================================================ */}
      <CompareSection />

      {/* ================================================================
          CUSTOMERS / SOCIAL PROOF
         ================================================================ */}
      <CustomersSection />

      {/* ================================================================
          PRICING (Dots / Rings / Grid Pattern)
         ================================================================ */}
      <Pricing onBookDemo={() => setDemoOpen(true)} />

      {/* ================================================================
          CLOSING CTA BAND (Dithered Backdrop) + ARCHITECTURAL FOOTER
         ================================================================ */}
      <DitherField className="border-b border-[#0f172a]/10">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 68% 60% at 50% 50%, rgba(244, 246, 252, 0.94) 0%, rgba(244, 246, 252, 0.72) 60%, rgba(244, 246, 252, 0.2) 100%)",
          }}
        />
        <div className="relative z-10 mx-auto max-w-[1240px] px-6 py-24 text-center sm:px-10 sm:py-28">
          <span className="rx-eyebrow">
            <span className="size-1.5 rounded-full bg-[#5271ff]" />
            Ready in two minutes
          </span>
          <h2 className="mx-auto mt-5 max-w-[640px] font-display text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#0f172a] sm:text-[46px]">
            Ready to bring{" "}
            <em className="font-serif text-[1.08em] font-normal italic text-[#3b5bdb]">
              clarity
            </em>{" "}
            to your support queue?
          </h2>
          <p className="mx-auto mt-4 max-w-[460px] text-[15.5px] leading-[1.65] text-[#475569]">
            Launch a dedicated, tenant-isolated Resolve X workspace in under two minutes.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <RimButton withArrow onClick={() => setDemoOpen(true)}>
              Book a demo
            </RimButton>
            <Link to="/signup" className="dh-rim-button dh-rim-button--white">
              Create workspace
            </Link>
          </div>
        </div>
      </DitherField>

      <footer className="relative border-t border-white/80 bg-[#e9eef8]">
        <div className="rx-dot-micro pointer-events-none absolute inset-0 opacity-25" aria-hidden="true" />
        <div className="relative z-10 mx-auto max-w-[1240px] px-6 py-14 sm:px-10">
          <div className="grid gap-10 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,0.7fr))]">
            <div>
              <Link to="/" className="inline-flex items-center gap-2.5">
                <LogoMark className="size-5" />
                <span className="font-display text-[17px] font-bold tracking-[-0.025em] text-[#0f172a]">
                  Resolve X
                </span>
              </Link>
              <p className="mt-3 max-w-[300px] text-[13.5px] leading-[1.6] text-[#475569]">
                Multi-tenant B2B AI customer support — unified chat, Voice AI, and SLA-backed
                escalation queues.
              </p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#0f172a]/8 bg-white/75 px-3 py-1 font-mono text-[10.5px] text-[#334155] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
                <ShieldCheck className="size-3.5 text-[#5271ff]" />
                SOC 2 Type II · Tenant-Isolated
              </div>
            </div>

            <div>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#64748b]">
                Platform
              </div>
              <ul className="mt-3.5 space-y-2.5 text-[13.5px] text-[#334155]">
                <li>
                  <a href="#product" className="transition-colors hover:text-[#0f172a]">
                    Architecture
                  </a>
                </li>
                <li>
                  <a href="#customers" className="transition-colors hover:text-[#0f172a]">
                    Customers
                  </a>
                </li>
                <li>
                  <a href="#pricing" className="transition-colors hover:text-[#0f172a]">
                    Pricing
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#64748b]">
                Workspace
              </div>
              <ul className="mt-3.5 space-y-2.5 text-[13.5px] text-[#334155]">
                <li>
                  <Link to="/login" className="transition-colors hover:text-[#0f172a]">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link to="/signup" className="transition-colors hover:text-[#0f172a]">
                    Create workspace
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setDemoOpen(true)}
                    className="cursor-pointer transition-colors hover:text-[#0f172a]"
                  >
                    Book a demo
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#64748b]">
                Telemetry
              </div>
              <ul className="mt-3.5 space-y-2.5 font-mono text-[12px] text-[#475569]">
                <li className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-[#10b981]" />
                  <span>99.98% uptime</span>
                </li>
                <li>&lt; 14s median AI SLA</li>
                <li>EU-West &amp; US-East</li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-[#0f172a]/8 pt-6 text-[12px] text-[#64748b] sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} Resolve X Inc. All rights reserved.</span>
            <span className="font-mono text-[11px]">Built for calm, predictable resolution</span>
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
              <RimButton className="w-full" onClick={() => resetDemoModal(false)}>
                Done
              </RimButton>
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
                  className="h-10 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13.5px] text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#5271ff] focus:outline-none"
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
                  className="h-10 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13.5px] text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#5271ff] focus:outline-none"
                />
              </div>
              <RimButton type="submit" withArrow className="w-full">
                Request walkthrough
              </RimButton>
            </form>
          )}
        </DialogContent>
      </Dialog>
      </div>
    </ReactLenis>
  )
}

import type { ReactNode } from "react"
import { CheckCircle2, ShieldCheck, Sparkles } from "lucide-react"
import { LogoMark } from "@/components/layout/Sidebar"

const points = [
  "Unified conversations across chat, voice, email and WhatsApp",
  "AI agents that resolve routine requests before they reach your team",
  "Granular roles, approvals and audit trails for every workspace",
]

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[minmax(0,1fr)_minmax(440px,520px)]">
      <div className="relative hidden overflow-hidden bg-[#0b1220] px-12 py-10 text-white lg:flex lg:flex-col">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(circle at 18% 12%, rgba(37,99,235,0.55), transparent 34%), radial-gradient(circle at 84% 78%, rgba(14,165,233,0.32), transparent 38%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />

        <div className="relative flex items-center gap-3">
          <LogoMark className="size-8" />
          <span className="text-[20px] font-bold tracking-[-0.02em]">Resolve X</span>
        </div>

        <div className="relative my-auto max-w-[520px] py-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[12px] font-medium text-[#bfdbfe]">
            <Sparkles className="size-3.5" />
            Customer support, resolved
          </span>
          <h1 className="mt-6 text-[40px] font-bold leading-[1.08] tracking-[-0.03em]">
            One workspace for every customer conversation.
          </h1>
          <p className="mt-5 max-w-[440px] text-[15px] leading-relaxed text-[#94a3b8]">
            Bring your team, AI agents and customer channels together with the context needed to
            resolve issues faster.
          </p>

          <ul className="mt-9 space-y-4">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-[13.5px] text-[#cbd5e1]">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#60a5fa]" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-2 text-[12px] text-[#64748b]">
          <ShieldCheck className="size-4 text-[#60a5fa]" />
          Tenanted by design. Isolated by default.
        </div>
      </div>

      <div className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <LogoMark className="size-7" />
            <span className="text-[18px] font-bold tracking-[-0.02em] text-[#0f172a]">
              Resolve X
            </span>
          </div>
          <h2 className="text-[26px] font-bold tracking-[-0.02em] text-[#0f172a]">{title}</h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#64748b]">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <div className="mt-6 text-[13px] text-[#64748b]">{footer}</div>
        </div>
      </div>
    </div>
  )
}

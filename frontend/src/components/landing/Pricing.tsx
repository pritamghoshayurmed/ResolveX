import { useState } from "react"
import { Link } from "react-router-dom"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowRight, Check } from "lucide-react"
import { handleSpotlightMove } from "@/components/landing/MotionPrimitives"
import "./pricing.css"

const plans = [
  {
    name: "Starter",
    tag: "Core teams",
    art: "dots",
    monthly: "$79",
    yearly: "$790",
    about: "Up to 5 seats, unified chat & email inbox, and 2,500 AI resolutions/mo.",
    features: [
      "Unified Chat & Email queue",
      "Verified KB citations",
      "2,500 AI resolutions / mo",
    ],
  },
  {
    name: "Growth",
    tag: "Scale AI & Voice",
    art: "rings",
    monthly: "$249",
    yearly: "$2,490",
    popular: true,
    about: "Up to 25 seats, Voice AI, WhatsApp, custom escalation rules & SLA tracking.",
    features: [
      "Inbound Voice AI & WhatsApp",
      "Custom escalation & SLA policies",
      "15,000 AI resolutions / mo",
    ],
  },
  {
    name: "Scale",
    tag: "Enterprise isolation",
    art: "grid",
    monthly: "$599",
    yearly: "$5,990",
    about: "Multi-workspace isolation, SAML SSO, immutable audit log & priority routing.",
    features: [
      "Dedicated tenant VPC isolation",
      "SAML SSO & immutable JSONL audit",
      "Unlimited workspaces & custom SLA",
    ],
  },
] as const

interface PricingProps {
  onBookDemo?: () => void
}

export function Pricing({ onBookDemo }: PricingProps) {
  const [period, setPeriod] = useState<"monthly" | "yearly">("yearly")

  return (
    <section id="pricing" className="dh-pricing rx-band-porcelain">
      <div className="rx-dot-micro pointer-events-none absolute inset-0 opacity-35" aria-hidden="true" />
      <div className="dh-pricing-inner">
        <header className="dh-pricing-head">
          <div className="max-w-[560px]">
            <span className="rx-eyebrow">
              <span className="size-1.5 rounded-full bg-[#5271ff]" />
              05 · Transparent Pricing
            </span>
            <h2 className="mt-4 font-display text-[34px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#0f172a] sm:text-[42px]">
              Plans built to{" "}
              <em className="font-serif text-[1.08em] font-normal italic text-[#3b5bdb]">
                scale with resolution.
              </em>
            </h2>
            <p className="mt-3 text-[15px] leading-[1.6] text-[#475569]">
              Start in minutes with tenant-isolated workspaces. Move up seamlessly as your volume grows.
            </p>
          </div>

          <div
            className="rx-well inline-flex items-center p-1"
            role="radiogroup"
            aria-label="Billing period"
          >
            <button
              type="button"
              role="radio"
              aria-checked={period === "monthly"}
              onClick={() => setPeriod("monthly")}
              className={`relative cursor-pointer rounded-lg px-4 py-1.5 text-[13px] font-medium transition-colors ${
                period === "monthly" ? "text-[#0f172a]" : "text-[#64748b] hover:text-[#0f172a]"
              }`}
            >
              {period === "monthly" && (
                <motion.span
                  layoutId="pricing-period-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-white shadow-[0_1px_2px_rgba(15,23,42,0.1)]"
                />
              )}
              <span className="relative z-10">Monthly</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={period === "yearly"}
              onClick={() => setPeriod("yearly")}
              className={`relative inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-[13px] font-medium transition-colors ${
                period === "yearly" ? "text-[#0f172a]" : "text-[#64748b] hover:text-[#0f172a]"
              }`}
            >
              {period === "yearly" && (
                <motion.span
                  layoutId="pricing-period-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-white shadow-[0_1px_2px_rgba(15,23,42,0.1)]"
                />
              )}
              <span className="relative z-10">Yearly</span>
              <span className="relative z-10 rounded-full bg-[#eff4ff] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#3b5bdb]">
                2 months free
              </span>
            </button>
          </div>
        </header>

        <div className="dh-pricing-plans">
          {plans.map((plan, idx) => {
            const isPopular = "popular" in plan && plan.popular
            return (
              <motion.article
                key={plan.name}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.14 }}
                transition={{ duration: 0.5, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                onMouseMove={handleSpotlightMove}
                className={`flex flex-col ${isPopular ? "rx-surface-featured" : "rx-surface"}`}
              >
                <div className={"dh-pricing-art dh-pricing-art--" + plan.art} aria-hidden="true" />
                {isPopular && <span className="dh-pricing-flag">Most Popular</span>}

                <div className="dh-pricing-body">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#64748b]">
                        {plan.tag}
                      </span>
                      <h3 className="mt-0.5 font-display text-[20px] font-semibold tracking-[-0.025em] text-[#0f172a]">
                        {plan.name}
                      </h3>
                    </div>

                    <div className="text-right">
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={`${plan.name}-${period}`}
                          initial={{ opacity: 0, y: 5, filter: "blur(3px)" }}
                          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                          exit={{ opacity: 0, y: -5, filter: "blur(3px)" }}
                          transition={{ duration: 0.2 }}
                          className="block font-display text-[30px] font-bold leading-none tracking-[-0.035em] text-[#0f172a] tabular-nums"
                        >
                          {plan[period]}
                        </motion.span>
                      </AnimatePresence>
                      <span className="mt-1 block font-mono text-[11px] text-[#64748b]">
                        {period === "yearly" ? "per year" : "per month"}
                      </span>
                    </div>
                  </div>

                  <p className="mt-4 text-[13.5px] leading-[1.6] text-[#475569]">{plan.about}</p>

                  <ul className="mt-5 space-y-2.5 border-t border-[#0f172a]/8 pt-5">
                    {plan.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-center gap-2.5 text-[13px] text-[#334155]"
                      >
                        <span
                          className={`flex size-4 shrink-0 items-center justify-center rounded-full ${
                            isPopular
                              ? "bg-[#5271ff]/14 text-[#3b5bdb]"
                              : "bg-[#eef2fa] text-[#475569]"
                          }`}
                        >
                          <Check className="size-2.5 stroke-[2.5]" />
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-6">
                    {isPopular ? (
                      <Link
                        to="/signup"
                        className="dh-rim-button w-full"
                        style={{ height: "2.85em", width: "100%" }}
                      >
                        Choose {plan.name}
                        <ArrowRight className="size-3.5" />
                      </Link>
                    ) : (
                      <Link
                        to="/signup"
                        className="dh-rim-button dh-rim-button--white w-full"
                        style={{ height: "2.85em", width: "100%" }}
                      >
                        Choose {plan.name}
                      </Link>
                    )}
                  </div>
                </div>
              </motion.article>
            )
          })}
        </div>

        <p className="dh-pricing-foot">
          More than 200 seats or custom compliance residency?{" "}
          {onBookDemo ? (
            <button type="button" onClick={onBookDemo}>
              Talk to us about Enterprise
            </button>
          ) : (
            <Link to="/signup">Talk to us about Enterprise</Link>
          )}
          .
        </p>
      </div>
    </section>
  )
}

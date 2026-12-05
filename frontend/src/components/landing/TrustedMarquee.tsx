import { motion } from "framer-motion"

const partnerLogos = [
  {
    name: "NORTHBEAM",
    mark: "M12 3L21 12L12 21L3 12L12 3Z",
    wordStyle: "font-display text-[17px] font-bold tracking-[0.06em] uppercase",
  },
  {
    name: "Finledger",
    mark: "M5 5H19V8.5H9V11H16V14.5H9V19H5V5Z",
    wordStyle: "font-serif text-[23px] italic tracking-[-0.01em]",
  },
  {
    name: "Harbor Health",
    mark: "M5 5H9V10.5H15V5H19V19H15V13.5H9V19H5V5Z",
    wordStyle: "font-display text-[17px] font-semibold tracking-[-0.02em]",
  },
  {
    name: "VANGUARD",
    mark: "M4 6L12 19L20 6H15.8L12 12.8L8.2 6H4Z",
    wordStyle: "font-display text-[16px] font-bold tracking-[0.12em] uppercase",
  },
  {
    name: "StrataPay",
    mark: "M5 8L12 4L19 8V16L12 20L5 16V8Z",
    wordStyle: "font-display text-[18px] font-semibold tracking-[-0.03em]",
  },
  {
    name: "Meridian",
    mark: "M12 4A8 8 0 1 0 20 12H16.5A4.5 4.5 0 1 1 12 7.5V4Z",
    wordStyle: "font-serif text-[22px] font-normal tracking-[0.01em]",
  },
]

function LogoRow({ suffix }: { suffix: string }) {
  return (
    <div
      className="flex shrink-0 items-center gap-14 pr-14 sm:gap-20 sm:pr-20"
      aria-hidden={suffix === "clone"}
    >
      {partnerLogos.map((logo) => (
        <div
          key={`${logo.name}-${suffix}`}
          className="group flex shrink-0 select-none items-center gap-2.5 text-[#94a3b8] transition-colors duration-200 hover:text-[#1e293b]"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-[18px] shrink-0 text-[#94a3b8] transition-colors duration-200 group-hover:text-[#5271ff]"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d={logo.mark} />
          </svg>
          <span className={logo.wordStyle}>{logo.name}</span>
        </div>
      ))}
    </div>
  )
}

export function TrustedMarquee() {
  return (
    <section
      aria-label="Trusted enterprise support teams"
      className="relative border-b border-[#0f172a]/8 bg-gradient-to-b from-[#f7f9fe] to-[#f3f6fd] py-9 sm:py-11"
    >
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-[1240px] px-6 sm:px-10"
      >
        <p className="text-center font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#64748b]">
          Chosen by high-compliance support teams &amp; enterprises worldwide
        </p>

        <div className="rx-marquee-viewport mt-7">
          <div className="rx-marquee-track">
            <LogoRow suffix="primary" />
            <LogoRow suffix="clone" />
          </div>
        </div>
      </motion.div>
    </section>
  )
}

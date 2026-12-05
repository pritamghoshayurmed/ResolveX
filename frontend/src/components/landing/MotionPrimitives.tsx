import { useEffect, type MouseEvent, type ReactNode } from "react"
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion"
import { useLenis } from "lenis/react"

/**
 * Syncs Lenis smooth scrolling state with modal open/close and handles
 * smooth anchor navigation across the landing page.
 */
export function LenisController({ paused }: { paused: boolean }) {
  const lenis = useLenis()

  useEffect(() => {
    if (!lenis) return
    if (paused) {
      lenis.stop()
    } else {
      lenis.start()
    }
  }, [lenis, paused])

  useEffect(() => {
    if (!lenis) return
    const handleAnchorClick = (e: globalThis.MouseEvent) => {
      const target = e.target as HTMLElement | null
      const anchor = target?.closest('a[href^="#"]') as HTMLAnchorElement | null
      if (!anchor) return
      const hash = anchor.getAttribute("href")
      if (!hash || hash.length < 2) return
      const el = document.querySelector(hash)
      if (!el) return
      e.preventDefault()
      lenis.scrollTo(el as HTMLElement, { duration: 1.15 })
    }
    document.addEventListener("click", handleAnchorClick)
    return () => document.removeEventListener("click", handleAnchorClick)
  }, [lenis])

  return null
}

/**
 * Razor-thin fixed scroll progress indicator along the top edge of the viewport.
 */
export function ScrollProgressHairline() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  })

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-gradient-to-r from-[#5271ff] via-[#3b82f6] to-[#6366f1]"
      style={{ scaleX }}
    />
  )
}

/**
 * Pointer-tracking spotlight helper for tactile porcelain/metallic cards.
 */
export function handleSpotlightMove(e: MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect()
  const x = `${e.clientX - rect.left}px`
  const y = `${e.clientY - rect.top}px`
  e.currentTarget.style.setProperty("--mx", x)
  e.currentTarget.style.setProperty("--my", y)
}

export function RevealBlock({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  const prefersReduced = useReducedMotion()

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{
        duration: 0.58,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

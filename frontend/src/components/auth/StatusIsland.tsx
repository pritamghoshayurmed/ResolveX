import { useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react"
import "./status-island.css"
import "./spinner.css"

export type IslandState = "rest" | "busy" | "done"

interface StatusIslandProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  state?: IslandState
  rest: ReactNode
  busy: ReactNode
  done: ReactNode
  time?: number
}

/**
 * Morphing obsidian-cobalt status capsule that reshapes smoothly across
 * rest, busy (with progress fill sweep), and done states.
 */
export function StatusIsland({
  state = "rest",
  rest,
  busy,
  done,
  time = 2600,
  className = "",
  ...props
}: StatusIslandProps) {
  const island = useRef<HTMLButtonElement | null>(null)

  useLayoutEffect(() => {
    const fit = () => {
      const el = island.current
      if (!el) return
      const part = el.querySelector<HTMLElement>(`[data-for="${state}"]`)
      if (!part) return
      el.style.setProperty("--dh-island-width", `${part.offsetWidth}px`)
    }
    fit()
    void document.fonts?.ready.then(fit)
  }, [state, rest, busy, done])

  return (
    <button
      ref={island}
      type="button"
      data-state={state}
      aria-live="polite"
      className={className ? `dh-island ${className}` : "dh-island"}
      style={{ "--dh-island-time": `${time}ms` } as React.CSSProperties}
      {...props}
    >
      <span data-for="rest">{rest}</span>
      <span data-for="busy">
        <span className="dh-spinner" />
        {busy}
      </span>
      <span data-for="done">
        <i>
          <svg
            viewBox="0 0 16 16"
            width="13"
            height="13"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3.5 8.5l3 3 6-7" />
          </svg>
        </i>
        {done}
      </span>
    </button>
  )
}

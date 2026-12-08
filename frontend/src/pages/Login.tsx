import { useEffect, useRef, useState, type FormEvent } from "react"
import { motion } from "framer-motion"
import { Check, Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { LogoMark } from "@/components/layout/Sidebar"
import { StatusIsland, type IslandState } from "@/components/auth/StatusIsland"
import { useToast } from "@/components/ui/toast"
import { useAuth, DEMO_CREDENTIALS, SHOW_DEMO_LOGIN } from "@/auth/AuthProvider"
import { errorMessage } from "@/lib/api"
import "@/components/auth/sign-in.css"

function Google() {
  return (
    <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor" aria-hidden="true">
      <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" />
    </svg>
  )
}

function GitHub() {
  return (
    <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor" aria-hidden="true">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  )
}

export function Login() {
  const { login } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState<string>(SHOW_DEMO_LOGIN ? DEMO_CREDENTIALS.email : "")
  const [password, setPassword] = useState<string>(SHOW_DEMO_LOGIN ? DEMO_CREDENTIALS.password : "")
  const [showPassword, setShowPassword] = useState(false)
  const [ssoOpen, setSsoOpen] = useState(false)
  const [ssoDomain, setSsoDomain] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [islandState, setIslandState] = useState<IslandState>("rest")

  const timersRef = useRef<number[]>([])

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id)
    }
  }, [])

  const requestedPath = (location.state as { from?: string } | null)?.from
  const destination =
    requestedPath && requestedPath.startsWith("/") ? requestedPath : "/dashboard"

  const fillDemoCredentials = () => {
    setEmail(DEMO_CREDENTIALS.email)
    setPassword(DEMO_CREDENTIALS.password)
    setError(null)
    toast({
      title: "Demo credentials filled",
      description: `Ready to sign in as ${DEMO_CREDENTIALS.email}.`,
    })
  }

  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      const id = window.setTimeout(resolve, ms)
      timersRef.current.push(id)
    })

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (islandState !== "rest") return

    setError(null)
    setIslandState("busy")

    try {
      const session = await login({ email: email.trim(), password })
      setIslandState("done")
      await wait(420)
      const firstName = session.user.full_name.trim().split(/\s+/)[0] || "there"
      toast({
        title: `Welcome back, ${firstName}!`,
        description: `You are signed in to ${session.organization.name}.`,
        variant: "success",
      })
      navigate(destination, { replace: true })
    } catch (caught) {
      setIslandState("rest")
      setError(errorMessage(caught))
    }
  }

  const handleOAuthDemo = (provider: "Google" | "GitHub") => {
    toast({
      title: `${provider} sign-in is not available yet`,
      description: "Sign in with your email and password.",
    })
  }

  const handleSsoSubmit = () => {
    if (!ssoDomain.trim()) {
      toast({
        title: "Enter your workspace domain",
        description: "For example: northbeam.io",
      })
      return
    }
    toast({
      title: "SAML SSO is not configured for this workspace",
      description: "Sign in with your email and password.",
    })
  }

  const islandRestLabel = (
    <span className="inline-flex items-center gap-2">
      <ShieldCheck className="size-3.5 text-[#94a3b8]" />
      <span className="font-medium text-white">SOC 2</span>
      <span className="text-white/25">|</span>
      <span className="text-[#94a3b8]">Tenant ready</span>
    </span>
  )

  return (
    <section className="dh-signin">
      {/* Top & Bottom Cobalt Halftone Dot Fades (no grid) */}
      <div className="dh-signin-dots-top" aria-hidden="true" />
      <div className="dh-signin-dots-bottom" aria-hidden="true" />

      <div className="dh-signin-frame">
        {/* Top Bar */}
        <header>
          <Link to="/" className="dh-signin-brand-pill focus-visible:outline-none">
            <LogoMark className="size-5" />
            <span className="font-display text-[15.5px] font-bold tracking-[-0.025em] text-[#0f172a]">
              Resolve X
            </span>
          </Link>

          <div className="hidden md:block">
            <StatusIsland
              state={islandState}
              rest={islandRestLabel}
              busy="Signing in..."
              done="Workspace unlocked"
              time={650}
              onClick={SHOW_DEMO_LOGIN && islandState === "rest" ? fillDemoCredentials : undefined}
              title={SHOW_DEMO_LOGIN ? "Click to fill demo workspace credentials" : undefined}
            />
          </div>

          <div className="dh-signin-header-cta">
            <span className="hidden sm:inline">New to Resolve X?</span>
            <Link className="dh-signin-header-link" to="/signup">
              Create account
            </Link>
          </div>
        </header>

        {/* Centered Light Porcelain Sign-In Card */}
        <main>
          <motion.form
            onSubmit={onSubmit}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            className="dh-signin-card space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="dh-signin-label">Sign in</p>
              <div className="md:hidden">
                <StatusIsland
                  state={islandState}
                  rest={islandRestLabel}
                  busy="Signing in"
                  done="Signed in"
                  time={650}
                  onClick={SHOW_DEMO_LOGIN && islandState === "rest" ? fillDemoCredentials : undefined}
                />
              </div>
            </div>

            <div>
              <h1>
                Welcome{" "}
                <em className="font-serif text-[1.08em] font-normal italic text-[#2557ff]">
                  back.
                </em>
              </h1>
              <p className="dh-signin-sub">Sign in to your workspace to continue.</p>
            </div>

            {/* Compact Demo Credentials Hint (development builds only) */}
            {SHOW_DEMO_LOGIN && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2557ff]/18 bg-[#eff4ff] px-3.5 py-2.5 text-[11.5px] text-[#334155]">
              <div className="min-w-0">
                <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#2557ff]">
                  Demo
                </span>{" "}
                <code className="font-mono text-[#0f172a]">{DEMO_CREDENTIALS.email}</code>
                <span className="mx-1.5 text-[#94a3b8]">·</span>
                <code className="font-mono text-[#0f172a]">{DEMO_CREDENTIALS.password}</code>
              </div>
              <button
                type="button"
                onClick={fillDemoCredentials}
                className="shrink-0 cursor-pointer font-mono text-[10.5px] font-semibold text-[#2557ff] underline decoration-[#2557ff]/40 underline-offset-2 hover:text-[#1d4ed8]"
              >
                Autofill
              </button>
            </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#b91c1c]"
              >
                {error}
              </div>
            )}

            <label className="dh-signin-field">
              <span className="dh-signin-field-head">
                <span>Email address</span>
              </span>
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                className="dh-signin-input"
              />
            </label>

            <label className="dh-signin-field">
              <span className="dh-signin-field-head">
                <span>Password</span>
                <button
                  type="button"
                  onClick={() =>
                    toast({
                      title: "Password reset",
                      description: SHOW_DEMO_LOGIN
                        ? `Self-service reset is not available yet. The demo account password is "${DEMO_CREDENTIALS.password}".`
                        : "Self-service reset is not available yet. Ask your workspace admin for help.",
                    })
                  }
                >
                  Forgot your password?
                </button>
              </span>
              <span className="relative block">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  className="dh-signin-input pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[#94a3b8] transition-colors hover:bg-[#f1f5f9] hover:text-[#334155]"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </span>
            </label>

            <button
              type="submit"
              disabled={islandState !== "rest"}
              className={`dh-signin-primary ${
                islandState === "done" ? "dh-signin-primary--done" : ""
              }`}
            >
              {islandState === "busy" && <span className="dh-spinner" />}
              {islandState === "done" && <Check className="size-4 stroke-[2.5]" />}
              <span>
                {islandState === "busy"
                  ? "Signing in..."
                  : islandState === "done"
                    ? "Signed in"
                    : "Sign in"}
              </span>
            </button>

            <div className="relative flex items-center py-1">
              <div className="h-px flex-1 bg-[#e2e8f0]" />
              <span className="px-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#94a3b8]">
                or continue with
              </span>
              <div className="h-px flex-1 bg-[#e2e8f0]" />
            </div>

            <div className="dh-signin-others">
              <button
                className="dh-signin-ghost"
                type="button"
                onClick={() => handleOAuthDemo("Google")}
              >
                <Google /> Google
              </button>
              <button
                className="dh-signin-ghost"
                type="button"
                onClick={() => handleOAuthDemo("GitHub")}
              >
                <GitHub /> GitHub
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSsoOpen((v) => !v)}
              className="dh-signin-more"
            >
              Sign in with a passkey or single sign-on
            </button>

            {ssoOpen && (
              <div className="space-y-2 rounded-xl border border-[#e2e8f0] bg-[#f8faff] p-3">
                <div className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#2557ff]">
                  <KeyRound className="size-3" />
                  Enterprise SAML / Passkey
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={ssoDomain}
                    onChange={(e) => setSsoDomain(e.target.value)}
                    placeholder="company.com"
                    className="dh-signin-input !h-9 min-w-0 flex-1 text-[12.5px]"
                  />
                  <button
                    type="button"
                    onClick={handleSsoSubmit}
                    className="dh-signin-ghost !h-9 shrink-0 px-3 text-[12px]"
                  >
                    Continue
                  </button>
                </div>
              </div>
            )}
          </motion.form>
        </main>

        {/* Bottom Footer */}
        <footer className="dh-signin-footer-bar">
          <p>© {new Date().getFullYear()} Resolve X Inc.</p>
          <p>
            By continuing you agree to our{" "}
            <button
              type="button"
              onClick={() =>
                toast({
                  title: "Terms of Service",
                  description: "Standard tenant-isolated enterprise workspace terms apply.",
                })
              }
            >
              Terms
            </button>{" "}
            and{" "}
            <button
              type="button"
              onClick={() =>
                toast({
                  title: "Privacy Policy",
                  description: "Workspace data and PII remain tenant-isolated and encrypted.",
                })
              }
            >
              Privacy policy
            </button>
            .
          </p>
        </footer>
      </div>
    </section>
  )
}

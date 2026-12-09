import { useEffect, useRef, useState, type FormEvent } from "react"
import { motion } from "framer-motion"
import { Check, ChevronDown, Eye, EyeOff, ShieldCheck } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { AuthLayout, GitHubIcon, GoogleIcon } from "@/components/auth/AuthLayout"
import { StatusIsland, type IslandState } from "@/components/auth/StatusIsland"
import { useToast } from "@/components/ui/toast"
import { useAuth } from "@/auth/AuthProvider"
import { errorMessage } from "@/lib/api"
import { industries } from "@/data/settingsDetail"

export function Signup() {
  const { signup } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState("")
  const [organizationName, setOrganizationName] = useState("")
  const [email, setEmail] = useState("")
  const [industry, setIndustry] = useState("Technology")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [islandState, setIslandState] = useState<IslandState>("rest")

  const timersRef = useRef<number[]>([])

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id)
    }
  }, [])

  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      const id = window.setTimeout(resolve, ms)
      timersRef.current.push(id)
    })

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (islandState !== "rest") return

    setError(null)
    if (password.length < 10) {
      setError("Password must be at least 10 characters.")
      return
    }

    setIslandState("busy")

    try {
      await wait(650)
      setIslandState("done")
      await wait(420)

      const session = await signup({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        organization_name: organizationName.trim(),
        industry,
      })
      const firstName = session.user.full_name.trim().split(/\s+/)[0] || "there"
      toast({
        title: `Welcome to ResolveX, ${firstName}!`,
        description: `${session.organization.name} is ready. Invite your team to get started.`,
        variant: "success",
        duration: 8000,
      })
      navigate("/dashboard", { replace: true })
    } catch (caught) {
      setIslandState("rest")
      setError(errorMessage(caught))
    }
  }

  const handleOAuthDemo = (provider: "Google" | "GitHub") => {
    toast({
      title: `${provider} SSO in demo mode`,
      description: "Complete the workspace form below to launch your 14-day trial.",
    })
  }

  const islandRestLabel = (
    <span className="inline-flex items-center gap-2">
      <ShieldCheck className="size-3.5 text-[#94a3b8]" />
      <span className="font-medium text-white">14-day trial</span>
      <span className="text-white/25">|</span>
      <span className="text-[#94a3b8]">Up to 10 seats</span>
    </span>
  )

  return (
    <AuthLayout
      headerPrompt="Already have an account?"
      headerLinkText="Sign in"
      headerLinkTo="/login"
      island={
        <StatusIsland
          state={islandState}
          rest={islandRestLabel}
          busy="Provisioning..."
          done="Workspace ready"
          time={650}
          className={islandState === "rest" ? "!cursor-default" : undefined}
        />
      }
    >
      {/* Centered Light Porcelain Sign-Up Card */}
      <motion.form
        onSubmit={onSubmit}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
        className="dh-signin-card dh-signin-card--wide space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="dh-signin-label">Start free trial</p>
          <div className="md:hidden">
            <StatusIsland
              state={islandState}
              rest={islandRestLabel}
              busy="Creating"
              done="Ready"
              time={650}
              className={islandState === "rest" ? "!cursor-default" : undefined}
            />
          </div>
        </div>

        <div>
          <h1>
            Start your{" "}
            <em className="font-serif text-[1.08em] font-normal italic text-[#2557ff]">
              workspace.
            </em>
          </h1>
          <p className="dh-signin-sub">
            Create a tenant-isolated workspace and invite your team right away.
          </p>
        </div>

        {/* Compact Trial Hint */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2557ff]/18 bg-[#eff4ff] px-3.5 py-2.5 text-[11.5px] text-[#334155]">
          <div className="min-w-0">
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#2557ff]">
              Trial
            </span>{" "}
            <span>14-day free trial</span>
            <span className="mx-1.5 text-[#94a3b8]">·</span>
            <span>Up to 10 seats</span>
          </div>
          <span className="shrink-0 font-mono text-[10.5px] font-semibold text-[#2557ff]">
            No card required
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#b91c1c]"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="dh-signin-field">
            <span className="dh-signin-field-head">
              <span>Full name</span>
            </span>
            <input
              required
              minLength={2}
              name="fullName"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              className="dh-signin-input"
            />
          </label>

          <label className="dh-signin-field">
            <span className="dh-signin-field-head">
              <span>Workspace name</span>
            </span>
            <input
              required
              minLength={2}
              name="organizationName"
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              placeholder="Acme Support"
              className="dh-signin-input"
            />
          </label>
        </div>

        <label className="dh-signin-field">
          <span className="dh-signin-field-head">
            <span>Work email</span>
          </span>
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="dh-signin-input"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="dh-signin-field">
            <span className="dh-signin-field-head">
              <span>Industry</span>
            </span>
            <span className="relative block">
              <select
                name="industry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="dh-signin-input appearance-none pr-9"
              >
                {industries.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#94a3b8]"
              />
            </span>
          </label>

          <label className="dh-signin-field">
            <span className="dh-signin-field-head">
              <span>Password</span>
            </span>
            <span className="relative block">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                required
                minLength={10}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="10+ characters"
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
        </div>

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
              ? "Creating workspace..."
              : islandState === "done"
                ? "Workspace created"
                : "Create workspace"}
          </span>
        </button>

        <div className="relative flex items-center py-1">
          <div className="h-px flex-1 bg-[#e2e8f0]" />
          <span className="px-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#94a3b8]">
            or sign up with
          </span>
          <div className="h-px flex-1 bg-[#e2e8f0]" />
        </div>

        <div className="dh-signin-others">
          <button
            className="dh-signin-ghost"
            type="button"
            onClick={() => handleOAuthDemo("Google")}
          >
            <GoogleIcon /> Google
          </button>
          <button
            className="dh-signin-ghost"
            type="button"
            onClick={() => handleOAuthDemo("GitHub")}
          >
            <GitHubIcon /> GitHub
          </button>
        </div>
      </motion.form>
    </AuthLayout>
  )
}

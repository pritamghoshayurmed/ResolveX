import { useState, type FormEvent } from "react"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { AuthLayout } from "@/components/auth/AuthLayout"
import { useToast } from "@/components/ui/toast"
import { useAuth, DEMO_CREDENTIALS } from "@/auth/AuthProvider"
import { errorMessage } from "@/lib/api"

const inputCls =
  "h-11 w-full rounded-[10px] border border-[#e2e8f0] bg-white px-3.5 text-[13.5px] text-[#0f172a] outline-none transition-colors placeholder:text-[#94a3b8] focus:border-[#c7d7f5] focus:ring-2 focus:ring-[#2563eb]/15"

export function Login() {
  const { login } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState<string>(DEMO_CREDENTIALS.email)
  const [password, setPassword] = useState<string>(DEMO_CREDENTIALS.password)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const requestedPath = (location.state as { from?: string } | null)?.from
  const destination =
    requestedPath && requestedPath.startsWith("/") ? requestedPath : "/dashboard"

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const session = await login({ email: email.trim(), password })
      const firstName = session.user.full_name.trim().split(/\s+/)[0] || "there"
      toast({
        title: `Welcome back, ${firstName}!`,
        description: `You are signed in to ${session.organization.name}.`,
        variant: "success",
      })
      navigate(destination, { replace: true })
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your workspace to pick up where your team left off."
      footer={
        <>
          New to Resolve X?{" "}
          <Link to="/signup" className="font-semibold text-[#2563eb] hover:underline">
            Create a workspace
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="rounded-[10px] border border-[#dbeafe] bg-[#eff6ff] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#1d4ed8]">
          <span className="font-semibold">Demo credentials:</span>{" "}
          <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11.5px]">
            {DEMO_CREDENTIALS.email}
          </code>{" "}
          /{" "}
          <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11.5px]">
            {DEMO_CREDENTIALS.password}
          </code>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-3 text-[12.5px] leading-relaxed text-[#b91c1c]"
          >
            {error}
          </div>
        )}

        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">Work email</span>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
            className={inputCls}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">Password</span>
          <span className="relative block">
            <input
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              className={`${inputCls} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-[#475569]"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#2563eb] text-[13.5px] font-semibold text-white shadow-[0_1px_2px_rgba(15,23,42,0.08)] transition-colors hover:bg-[#1d4ed8] disabled:pointer-events-none disabled:opacity-60"
        >
          {submitting && <Loader2 className="size-4 animate-spin" />}
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </AuthLayout>
  )
}

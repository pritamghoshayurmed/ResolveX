import { useState, type FormEvent } from "react"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
import { AuthLayout } from "@/components/auth/AuthLayout"
import { useToast } from "@/components/ui/toast"
import { useAuth } from "@/auth/AuthProvider"
import { errorMessage } from "@/lib/api"
import { industries } from "@/data/settingsDetail"

const inputCls =
  "h-11 w-full rounded-[10px] border border-[#e2e8f0] bg-white px-3.5 text-[13.5px] text-[#0f172a] outline-none transition-colors placeholder:text-[#94a3b8] focus:border-[#c7d7f5] focus:ring-2 focus:ring-[#2563eb]/15"

export function Signup() {
  const { signup } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState("")
  const [organizationName, setOrganizationName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [industry, setIndustry] = useState("Technology")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    if (password.length < 10) {
      setError("Password must be at least 10 characters.")
      return
    }
    setSubmitting(true)
    try {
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
      setError(errorMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Start your workspace"
      subtitle="Create a workspace for your team. You will be the owner and can invite teammates right away."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-[#2563eb] hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-3.5">
        <div className="flex items-center justify-between rounded-[10px] border border-[#dbeafe] bg-[#eff6ff] px-3.5 py-2.5 text-[12px] font-medium text-[#1d4ed8]">
          <span>14-day free trial</span>
          <span className="text-[#2563eb]/70">Up to 10 seats</span>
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
          <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">Full name</span>
          <input
            required
            minLength={2}
            autoComplete="name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Your name"
            className={inputCls}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">
            Workspace name
          </span>
          <input
            required
            minLength={2}
            value={organizationName}
            onChange={(event) => setOrganizationName(event.target.value)}
            placeholder="Acme Support"
            className={inputCls}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">
            Work email
          </span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
            className={inputCls}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">Industry</span>
            <select
              value={industry}
              onChange={(event) => setIndustry(event.target.value)}
              className={`${inputCls} appearance-none`}
            >
              {industries.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">Password</span>
            <span className="relative block">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={10}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="10+ characters"
                className={`${inputCls} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-[#475569]"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#2563eb] text-[13.5px] font-semibold text-white shadow-[0_1px_2px_rgba(15,23,42,0.08)] transition-colors hover:bg-[#1d4ed8] disabled:pointer-events-none disabled:opacity-60"
        >
          {submitting && <Loader2 className="size-4 animate-spin" />}
          {submitting ? "Creating workspace..." : "Create workspace"}
        </button>

        <p className="text-center text-[11.5px] leading-relaxed text-[#94a3b8]">
          By creating a workspace you agree to the Terms of Service and Privacy Policy.
        </p>
      </form>
    </AuthLayout>
  )
}

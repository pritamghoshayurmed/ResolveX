import { useEffect, useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { CheckCircle2, Loader2, XCircle } from "lucide-react"
import { Panel } from "@/components/ui/panel"
import { useAuth } from "@/auth/AuthProvider"
import { acceptInvitation, errorMessage } from "@/lib/api"

type State =
  | { status: "working" }
  | { status: "accepted"; message: string; organizationName: string }
  | { status: "error"; message: string }

export function AcceptInvite() {
  const { token } = useParams<{ token: string }>()
  const { switchOrg } = useAuth()
  const started = useRef(false)
  const [state, setState] = useState<State>({ status: "working" })

  useEffect(() => {
    if (!token || started.current) return
    started.current = true
    void (async () => {
      try {
        const result = await acceptInvitation(token)
        await switchOrg(result.organization.id)
        setState({
          status: "accepted",
          message: result.message,
          organizationName: result.organization.name,
        })
      } catch (caught) {
        setState({ status: "error", message: errorMessage(caught) })
      }
    })()
  }, [switchOrg, token])

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6">
      <Panel className="w-full max-w-md px-6 py-8 text-center">
        {state.status === "working" && (
          <>
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#eff6ff]">
              <Loader2 className="size-6 animate-spin text-[#2563eb]" />
            </span>
            <h1 className="mt-4 text-[18px] font-semibold text-[#0f172a]">Joining workspace</h1>
            <p className="mt-1.5 text-[13px] text-[#64748b]">
              Verifying your invitation and switching your active workspace.
            </p>
          </>
        )}

        {state.status === "accepted" && (
          <>
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#ecfdf5]">
              <CheckCircle2 className="size-7 text-[#059669]" />
            </span>
            <h1 className="mt-4 text-[18px] font-semibold text-[#0f172a]">
              You joined {state.organizationName}
            </h1>
            <p className="mt-1.5 text-[13px] text-[#64748b]">{state.message}</p>
            <div className="mt-5 flex justify-center gap-2">
              <Link
                to="/team"
                className="inline-flex h-9 items-center rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-semibold text-white hover:bg-[#1d4ed8]"
              >
                Open team
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex h-9 items-center rounded-lg border border-[#e2e8f0] px-4 text-[12.5px] font-medium text-[#334155] hover:bg-[#f8fafc]"
              >
                Dashboard
              </Link>
            </div>
          </>
        )}

        {state.status === "error" && (
          <>
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#fef2f2]">
              <XCircle className="size-7 text-[#dc2626]" />
            </span>
            <h1 className="mt-4 text-[18px] font-semibold text-[#0f172a]">
              Could not accept invitation
            </h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#64748b]">{state.message}</p>
            <p className="mt-3 text-[12px] text-[#94a3b8]">
              Sign in with the email address that received the invitation, or ask a workspace admin
              for a new link.
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <Link
                to="/dashboard"
                className="inline-flex h-9 items-center rounded-lg border border-[#e2e8f0] px-4 text-[12.5px] font-medium text-[#334155] hover:bg-[#f8fafc]"
              >
                Go to dashboard
              </Link>
            </div>
          </>
        )}
      </Panel>
    </div>
  )
}

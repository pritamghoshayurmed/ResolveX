import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import * as api from "@/lib/api"
import type {
  ApiOrganization,
  ApiRoleSummary,
  ApiUser,
  ApiWorkspace,
  MeResponse,
} from "@/lib/api-types"
import { refreshSession, setUnauthorizedHandler } from "@/lib/http"

type AuthStatus = "loading" | "authenticated" | "anonymous"

/**
 * Local development convenience: the login page offers these credentials only in dev builds.
 * Seed the account once with `npm run seed:demo` (or sign up with these values).
 */
export const DEMO_CREDENTIALS = {
  email: "demo@resolvex.ai",
  password: "demo1234",
} as const

export const SHOW_DEMO_LOGIN =
  import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_LOGIN === "true"

export interface Session {
  user: ApiUser
  organization: ApiOrganization
  role: ApiRoleSummary
  permissions: string[]
  workspaces: ApiWorkspace[]
}

interface AuthContextValue extends Session {
  status: AuthStatus
  login: (input: { email: string; password: string }) => Promise<Session>
  signup: (input: {
    full_name: string
    email: string
    password: string
    organization_name: string
    industry?: string
  }) => Promise<Session>
  logout: () => Promise<void>
  switchOrg: (orgId: string) => Promise<void>
  reload: () => Promise<void>
  can: (permission: string) => boolean
}

const EMPTY_SESSION: Session = {
  user: {
    id: "",
    full_name: "",
    email: "",
    avatar_url: null,
    email_verified: false,
    status: "active",
  },
  organization: {
    id: "",
    name: "",
    slug: "",
    industry: null,
    plan: "trial",
    plan_status: "trialing",
    trial_ends_at: null,
  },
  role: { id: "", key: "", name: "", rank: 0 },
  permissions: [],
  workspaces: [],
}

const AuthContext = createContext<AuthContextValue | null>(null)

function fromMe(me: MeResponse): Session {
  return {
    user: me.user,
    organization: me.active_organization,
    role: me.role,
    permissions: me.permissions,
    workspaces: me.workspaces,
  }
}

/** Mirrors the backend rule: "*" grants everything and "x:manage" implies "x:read". */
export function hasPermission(granted: string[], required: string): boolean {
  if (granted.includes("*") || granted.includes(required)) return true
  if (required.endsWith(":read")) {
    return granted.includes(required.slice(0, -":read".length) + ":manage")
  }
  return false
}

// Shared across React StrictMode's double-mount so the refresh cookie is rotated only once.
let bootstrap: Promise<Session | null> | null = null

function restoreSession(): Promise<Session | null> {
  if (!bootstrap) {
    bootstrap = refreshSession()
      .then(() => api.me())
      .then(fromMe)
      .catch(() => null)
      .finally(() => {
        // Allow a fresh attempt after an explicit logout/login cycle.
        setTimeout(() => {
          bootstrap = null
        }, 0)
      })
  }
  return bootstrap
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading")
  const [session, setSession] = useState<Session>(EMPTY_SESSION)

  const applySession = useCallback((next: Session) => {
    setSession(next)
    setStatus("authenticated")
    return next
  }, [])

  const clearSession = useCallback(() => {
    setSession(EMPTY_SESSION)
    setStatus("anonymous")
  }, [])

  useEffect(() => {
    let cancelled = false
    restoreSession().then((restored) => {
      if (cancelled) return
      if (restored) applySession(restored)
      else clearSession()
    })
    setUnauthorizedHandler(() => clearSession())
    return () => {
      cancelled = true
      setUnauthorizedHandler(null)
    }
  }, [applySession, clearSession])

  const login = useCallback(
    async (input: { email: string; password: string }) => {
      await api.login({ email: input.email.trim(), password: input.password })
      return applySession(fromMe(await api.me()))
    },
    [applySession],
  )

  const signup = useCallback(
    async (input: {
      full_name: string
      email: string
      password: string
      organization_name: string
      industry?: string
    }) => {
      await api.signup({
        ...input,
        full_name: input.full_name.trim(),
        email: input.email.trim(),
        organization_name: input.organization_name.trim(),
      })
      return applySession(fromMe(await api.me()))
    },
    [applySession],
  )

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } finally {
      clearSession()
    }
  }, [clearSession])

  const switchOrg = useCallback(
    async (orgId: string) => {
      await api.switchOrganization(orgId)
      applySession(fromMe(await api.me()))
    },
    [applySession],
  )

  const reload = useCallback(async () => {
    applySession(fromMe(await api.me()))
  }, [applySession])

  const can = useCallback(
    (permission: string) => hasPermission(session.permissions, permission),
    [session.permissions],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      ...session,
      status,
      login,
      signup,
      logout,
      switchOrg,
      reload,
      can,
    }),
    [session, status, login, signup, logout, switchOrg, reload, can],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error("useAuth must be used inside AuthProvider")
  return context
}

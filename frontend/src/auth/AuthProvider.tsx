import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import type {
  ApiOrganization,
  ApiRoleSummary,
  ApiUser,
  ApiWorkspace,
} from "@/lib/api-types"

type AuthStatus = "loading" | "authenticated" | "anonymous"

export const DEMO_CREDENTIALS = {
  email: "demo@resolvex.ai",
  password: "demo1234",
} as const

const DEMO_STORAGE_KEY = "rx_demo_session"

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

const DEMO_ORGANIZATIONS: ApiOrganization[] = [
  {
    id: "resolvex",
    name: "ResolveX",
    slug: "resolvex",
    industry: "AI Customer Support",
    plan: "enterprise",
    plan_status: "active",
    trial_ends_at: null,
  },
  {
    id: "acme-robotics",
    name: "Acme Robotics",
    slug: "acme-robotics",
    industry: "Robotics",
    plan: "growth",
    plan_status: "active",
    trial_ends_at: null,
  },
]

const DEMO_WORKSPACES: ApiWorkspace[] = DEMO_ORGANIZATIONS.map((organization, index) => ({
  organization,
  membership_id: `demo-member-${index + 1}`,
  role: index === 0 ? "Owner" : "Admin",
  role_id: index === 0 ? "role-owner" : "role-admin",
}))

const DEMO_SESSION: Session = {
  user: {
    id: "demo-user-1",
    full_name: "Pritam Ghosh",
    email: DEMO_CREDENTIALS.email,
    avatar_url: null,
    email_verified: true,
    status: "active",
  },
  organization: DEMO_ORGANIZATIONS[0],
  role: { id: "role-owner", key: "owner", name: "Owner", rank: 100 },
  permissions: ["*"],
  workspaces: DEMO_WORKSPACES,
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

function readStoredSession(): Session | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Session
    if (
      parsed.organization?.id === "woodmaster-cnc" ||
      parsed.organization?.name === "Woodmaster CNC"
    ) {
      const migrated: Session = {
        ...parsed,
        organization: DEMO_ORGANIZATIONS[0],
        workspaces: DEMO_WORKSPACES,
      }
      writeStoredSession(migrated)
      return migrated
    }
    return parsed
  } catch {
    return null
  }
}

function writeStoredSession(session: Session | null): void {
  if (typeof window === "undefined") return
  try {
    if (session) {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(session))
    } else {
      window.localStorage.removeItem(DEMO_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initial] = useState<Session | null>(() => readStoredSession())
  const [status, setStatus] = useState<AuthStatus>(initial ? "authenticated" : "anonymous")
  const [session, setSession] = useState<Session>(initial ?? EMPTY_SESSION)

  const login = useCallback(async (input: { email: string; password: string }) => {
    const email = input.email.trim().toLowerCase()
    if (email !== DEMO_CREDENTIALS.email || input.password !== DEMO_CREDENTIALS.password) {
      throw new Error(
        `Invalid credentials. Use ${DEMO_CREDENTIALS.email} / ${DEMO_CREDENTIALS.password}.`,
      )
    }
    writeStoredSession(DEMO_SESSION)
    setSession(DEMO_SESSION)
    setStatus("authenticated")
    return DEMO_SESSION
  }, [])

  const signup = useCallback(
    async (input: {
      full_name: string
      email: string
      password: string
      organization_name: string
      industry?: string
    }) => {
      const slug =
        input.organization_name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "demo-workspace"
      const organization: ApiOrganization = {
        ...DEMO_ORGANIZATIONS[0],
        id: slug,
        name: input.organization_name.trim() || DEMO_ORGANIZATIONS[0].name,
        slug,
        industry: input.industry ?? "Technology",
      }
      const next: Session = {
        ...DEMO_SESSION,
        user: {
          ...DEMO_SESSION.user,
          full_name: input.full_name.trim() || DEMO_SESSION.user.full_name,
          email: input.email.trim() || DEMO_CREDENTIALS.email,
        },
        organization,
        workspaces: [
          {
            organization,
            membership_id: "demo-member-1",
            role: "Owner",
            role_id: "role-owner",
          },
        ],
      }
      writeStoredSession(next)
      setSession(next)
      setStatus("authenticated")
      return next
    },
    [],
  )

  const logout = useCallback(async () => {
    writeStoredSession(null)
    setSession(EMPTY_SESSION)
    setStatus("anonymous")
  }, [])

  const switchOrg = useCallback(async (orgId: string) => {
    setSession((current) => {
      const target = current.workspaces.find((workspace) => workspace.organization.id === orgId)
      if (!target) return current
      const next: Session = {
        ...current,
        organization: target.organization,
      }
      writeStoredSession(next)
      return next
    })
  }, [])

  const reload = useCallback(async () => {
    const stored = readStoredSession()
    if (stored) setSession(stored)
  }, [])

  // Backend authorization is removed; allow all UI actions in demo mode.
  const can = useCallback((_permission: string) => true, [])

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

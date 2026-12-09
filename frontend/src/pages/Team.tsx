import { useCallback, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import {
  BarChart3,
  Check,
  ChevronLeft,
  Copy,
  ChevronRight,
  Crown,
  Eye,
  Headset,
  Loader2,
  Mail,
  MoreVertical,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  UserRoundCheck,
  UserRoundCog,
  UserRoundPlus,
} from "lucide-react"
import { motion } from "framer-motion"
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts"
import { Panel } from "@/components/ui/panel"
import { Badge } from "@/components/ui/badge"
import { SelectMenu } from "@/components/ui/select-menu"
import { Switch } from "@/components/ui/switch"
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown"
import { useAuth } from "@/auth/AuthProvider"
import {
  approveInvitation,
  createDepartment,
  createInvitation,
  createRole,
  deleteDepartment,
  deleteRole,
  errorMessage,
  getOverview,
  getSettingsSection,
  listAllAuditLogs,
  listAllMembers,
  listDepartments,
  listInvitations,
  listPermissions,
  listRoles,
  removeMember,
  revokeInvitation,
  updateMember,
  updateTeamSettings,
} from "@/lib/api"
import type {
  AuditLog,
  Department,
  Invitation,
  Member,
  Permission,
  Role,
  TeamOverview,
  TeamSettings,
} from "@/lib/api-types"
import { cn, formatDate, formatTimestamp, getInitials, humanizeKey } from "@/lib/utils"

type Tab = "members" | "roles" | "activity" | "departments" | "settings"

const avatarTones = [
  "bg-[#dbeafe] text-[#2563eb]",
  "bg-[#fce7f3] text-[#db2777]",
  "bg-[#e0e7ff] text-[#4f46e5]",
  "bg-[#fef3c7] text-[#d97706]",
  "bg-[#ede9fe] text-[#7c3aed]",
  "bg-[#ccfbf1] text-[#0d9488]",
  "bg-[#ffe4e6] text-[#e11d48]",
  "bg-[#f1f5f9] text-[#475569]",
  "bg-[#dcfce7] text-[#16a34a]",
  "bg-[#ffedd5] text-[#ea580c]",
]

function toneFor(seed: string): string {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) % 997
  }
  return avatarTones[hash % avatarTones.length]
}

const presenceStyles: Record<string, { dot: string; badge: string; label: string }> = {
  online: { dot: "bg-[#22c55e]", badge: "bg-[#ecfdf5] text-[#059669]", label: "Online" },
  away: { dot: "bg-[#f59e0b]", badge: "bg-[#fffbeb] text-[#b45309]", label: "Away" },
  offline: { dot: "bg-[#cbd5e1]", badge: "bg-[#f1f5f9] text-[#64748b]", label: "Offline" },
  disabled: { dot: "bg-[#ef4444]", badge: "bg-[#fef2f2] text-[#dc2626]", label: "Disabled" },
}

function roleTone(rank: number): string {
  if (rank >= 100) return "bg-[#faf5ff] text-[#9333ea]"
  if (rank >= 80) return "bg-[#fff7ed] text-[#c2410c]"
  if (rank >= 60) return "bg-[#fff7ed] text-[#ea580c]"
  if (rank >= 40) return "bg-[#eff6ff] text-[#2563eb]"
  if (rank >= 30) return "bg-[#ecfdf5] text-[#059669]"
  return "bg-[#f1f5f9] text-[#64748b]"
}

function roleIcon(role: Pick<Role, "key" | "rank">) {
  if (role.rank >= 100) return { Icon: Crown, cls: "bg-[#faf5ff] text-[#9333ea]" }
  if (role.rank >= 80) return { Icon: Crown, cls: "bg-[#fff7ed] text-[#c2410c]" }
  if (role.rank >= 60) return { Icon: UserRoundCog, cls: "bg-[#fff7ed] text-[#ea580c]" }
  if (role.rank >= 40) return { Icon: Headset, cls: "bg-[#dbeafe] text-[#2563eb]" }
  if (role.key === "analyst" || role.rank >= 30)
    return { Icon: BarChart3, cls: "bg-[#ecfdf5] text-[#059669]" }
  return { Icon: Eye, cls: "bg-[#f1f5f9] text-[#64748b]" }
}

const kpiTones = {
  blue: { iconBg: "bg-[#dbeafe] text-[#2563eb]", stroke: "#3b82f6", Icon: UserRoundCheck },
  green: { iconBg: "bg-[#dcfce7] text-[#16a34a]", stroke: "#22c55e", Icon: UserRoundCheck },
  purple: { iconBg: "bg-[#faf5ff] text-[#9333ea]", stroke: "#a855f7", Icon: Crown },
  orange: { iconBg: "bg-[#fff7ed] text-[#c2410c]", stroke: "#f97316", Icon: Headset },
} as const

const teamSettingRows: {
  key: keyof TeamSettings
  title: string
  sub: string
}[] = [
  {
    key: "require_admin_approval",
    title: "Require admin approval for new members",
    sub: "New invites must be approved by an admin before joining",
  },
  {
    key: "auto_assign",
    title: "Auto-assign new conversations",
    sub: "Route new conversations to available agents automatically",
  },
  {
    key: "weekly_digest",
    title: "Weekly activity digest",
    sub: "Send a summary of team activity every Monday",
  },
  {
    key: "show_online_status",
    title: "Show online status",
    sub: "Let teammates see when members are online or away",
  },
]

function motionDelay(index: number) {
  return { duration: 0.45, delay: index * 0.06, ease: [0.21, 0.5, 0.4, 1] as const }
}

function memberPresence(member: Member): { dot: string; badge: string; label: string } {
  if (member.status === "disabled") return presenceStyles.disabled
  return presenceStyles[member.presence] ?? presenceStyles.offline
}

function auditIcon(action: string) {
  if (action.startsWith("member.role") || action.startsWith("role."))
    return { Icon: UserRoundCog, cls: "bg-[#f3e8ff] text-[#9333ea]" }
  if (action.startsWith("member.removed") || action.startsWith("member.status"))
    return { Icon: Trash2, cls: "bg-[#fef2f2] text-[#dc2626]" }
  if (action.startsWith("invitation"))
    return { Icon: UserRoundPlus, cls: "bg-[#dcfce7] text-[#16a34a]" }
  if (action.startsWith("settings"))
    return { Icon: Settings2, cls: "bg-[#fff7ed] text-[#ea580c]" }
  return { Icon: ShieldCheck, cls: "bg-[#dbeafe] text-[#2563eb]" }
}

function describeAudit(entry: AuditLog): string {
  const actor = entry.actor_name ?? entry.actor_email ?? "System"
  switch (entry.action) {
    case "organization.created":
      return `${actor} created the workspace`
    case "invitation.created":
      return `${actor} invited ${String(entry.details?.email ?? "a teammate")}`
    case "invitation.approved":
      return `${actor} approved an invitation`
    case "invitation.accepted":
      return `${actor} joined the workspace`
    case "invitation.revoked":
      return `${actor} revoked an invitation`
    case "member.role_updated": {
      const from = entry.details?.from
      const to = entry.details?.to
      return `${actor} changed a role${from && to ? ` from ${String(from)} to ${String(to)}` : ""}`
    }
    case "member.removed":
      return `${actor} removed ${String(entry.details?.email ?? "a member")}`
    case "settings.team.updated":
      return `${actor} updated team settings`
    default:
      return `${actor} ${humanizeKey(entry.action).toLowerCase()}`
  }
}

export function Team() {
  const { user, organization, role: currentRole, can } = useAuth()
  const [searchParams] = useSearchParams()
  const [tab, setTab] = useState<Tab>(() => {
    const requested = searchParams.get("tab")
    return requested === "roles" || requested === "activity" || requested === "departments" || requested === "settings"
      ? requested
      : "members"
  })
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("All")
  const [roleFilter, setRoleFilter] = useState("All roles")
  const [deptFilter, setDeptFilter] = useState("All departments")
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const [members, setMembers] = useState<Member[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [overview, setOverview] = useState<TeamOverview | null>(null)
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([])
  const [teamSettings, setTeamSettings] = useState<TeamSettings>({})
  const [permissionCatalog, setPermissionCatalog] = useState<Permission[]>([])

  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteEmail, setInviteEmail] = useState("")
  const [inviteRoleId, setInviteRoleId] = useState("")
  const [inviteDepartmentId, setInviteDepartmentId] = useState("")
  const [inviteBusy, setInviteBusy] = useState(false)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [inviteLink, setInviteLink] = useState<string | null>(null)
  const [pendingLinks, setPendingLinks] = useState<Record<string, string>>({})

  const [roleOpen, setRoleOpen] = useState(false)
  const [roleName, setRoleName] = useState("")
  const [roleDescription, setRoleDescription] = useState("")
  const [roleRank, setRoleRank] = useState("20")
  const [rolePermissions, setRolePermissions] = useState<Set<string>>(new Set())
  const [roleBusy, setRoleBusy] = useState(false)
  const [roleError, setRoleError] = useState<string | null>(null)

  const [departmentOpen, setDepartmentOpen] = useState(false)
  const [departmentName, setDepartmentName] = useState("")
  const [departmentDescription, setDepartmentDescription] = useState("")
  const [departmentBusy, setDepartmentBusy] = useState(false)
  const [departmentError, setDepartmentError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const [memberRows, roleRows, invitationRows, departmentRows, overviewRow] =
        await Promise.all([
          listAllMembers(),
          listRoles(),
          listInvitations(),
          listDepartments(),
          getOverview(),
        ])
      setMembers(memberRows)
      setRoles(roleRows)
      setInvitations(invitationRows.items)
      setDepartments(departmentRows)
      setOverview(overviewRow)

      const optional: Promise<void>[] = []
      if (can("team.audit.view")) {
        optional.push(
          listAllAuditLogs()
            .then(setAuditLogs)
            .catch(() => setAuditLogs([])),
        )
      }
      if (can("settings.view")) {
        optional.push(
          getSettingsSection("team")
            .then((section) => setTeamSettings(section.values as TeamSettings))
            .catch(() => setTeamSettings({})),
        )
      }
      await Promise.all(optional)
    } catch (caught) {
      setLoadError(errorMessage(caught))
    } finally {
      setLoading(false)
    }
  }, [can])

  useEffect(() => {
    void load()
  }, [load, organization.id])

  useEffect(() => {
    if (!can("team.role.manage")) return
    let active = true
    void listPermissions()
      .then((items) => {
        if (active) setPermissionCatalog(items)
      })
      .catch(() => {
        if (active) setPermissionCatalog([])
      })
    return () => {
      active = false
    }
  }, [can])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const inviteRoles = useMemo(
    () => roles.filter((role) => !role.is_owner && role.rank < currentRole.rank),
    [roles, currentRole.rank],
  )

  const roleLookup = useMemo(() => new Map(roles.map((role) => [role.id, role])), [roles])

  const kpis = useMemo(() => {
    const values = overview?.kpis ?? {}
    const total = values.total_members ?? members.length
    const active = values.active_members ?? members.filter((m) => m.status === "active").length
    const admins = values.admin_members ?? 0
    const agents = values.agent_members ?? 0
    const joined = values.new_members_this_month ?? 0
    const pct = (count: number) =>
      total === 0 ? "0%" : `${((count / total) * 100).toFixed(1)}% of total`
    return [
      {
        id: "total",
        title: "Total Members",
        value: total,
        sub: `+${joined} new this month`,
        tone: "blue" as const,
        sparkline: [4, 5, 5, 6, 6, 7, 7, 8],
      },
      {
        id: "active",
        title: "Active Members",
        value: active,
        sub: pct(active),
        tone: "green" as const,
        sparkline: [3, 4, 4, 5, 5, 6, 6, 7],
      },
      {
        id: "admin",
        title: "Admin Members",
        value: admins,
        sub: pct(admins),
        tone: "purple" as const,
        sparkline: [1, 1, 2, 1, 2, 2, 2, 2],
      },
      {
        id: "agents",
        title: "Agent Members",
        value: agents,
        sub: pct(agents),
        tone: "orange" as const,
        sparkline: [2, 3, 3, 4, 4, 4, 5, 5],
      },
    ]
  }, [overview, members])

  const filtered = useMemo(() => {
    let list = members
    const search = query.trim().toLowerCase()
    if (search) list = list.filter((m) => `${m.name} ${m.email}`.toLowerCase().includes(search))
    if (statusFilter !== "All") {
      list = list.filter((m) =>
        statusFilter === "Offline"
          ? m.presence === "offline" || m.status === "disabled"
          : m.presence === statusFilter.toLowerCase(),
      )
    }
    if (roleFilter !== "All roles") list = list.filter((m) => m.role_id === roleFilter)
    if (deptFilter !== "All departments") {
      list = list.filter((m) => m.department_id === deptFilter)
    }
    return list
  }, [members, query, statusFilter, roleFilter, deptFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / perPage))
  const safePage = Math.min(page, pageCount)
  const rows = filtered.slice((safePage - 1) * perPage, safePage * perPage)

  const distribution = useMemo(() => {
    const items = overview?.role_distribution ?? []
    const total = items.reduce((sum, item) => sum + item.value, 0)
    return items.map((item, index) => ({
      label: item.label,
      value: item.value,
      color: item.color ?? ["#3b82f6", "#a855f7", "#22c55e", "#94a3b8", "#fb923c"][index % 5],
      pct: total === 0 ? 0 : Math.round((item.value / total) * 100),
    }))
  }, [overview])

  const pendingInvitations = invitations.filter(
    (invitation) => invitation.status === "pending" || invitation.status === "pending_approval",
  )

  const activityRows = useMemo(() => {
    const search = query.trim().toLowerCase()
    if (!search) return auditLogs
    return auditLogs.filter((entry) =>
      `${entry.action} ${entry.actor_name ?? ""} ${entry.actor_email ?? ""}`
        .toLowerCase()
        .includes(search),
    )
  }, [auditLogs, query])

  const departmentMembers = (department: Department) =>
    members.filter((member) => member.department_id === department.id)

  const perform = async (
    key: string,
    action: () => Promise<void>,
    success: string,
  ) => {
    setBusy(key)
    setActionError(null)
    try {
      await action()
      setNotice(success)
      await load()
    } catch (caught) {
      setActionError(errorMessage(caught))
    } finally {
      setBusy(null)
    }
  }

  const openInvite = () => {
    setInviteEmail("")
    setInviteRoleId(inviteRoles[0]?.id ?? "")
    setInviteDepartmentId("")
    setInviteError(null)
    setInviteLink(null)
    setInviteOpen(true)
  }

  const copyInviteLink = async (link: string | null = inviteLink) => {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setNotice("Invitation link copied.")
    } catch {
      setInviteError("Could not copy automatically. Select the link and copy it manually.")
    }
  }

  const submitInvite = async () => {
    if (!inviteRoleId) {
      setInviteError("Choose a role for this teammate.")
      return
    }
    setInviteBusy(true)
    setInviteError(null)
    try {
      const invitation = await createInvitation({
        email: inviteEmail.trim(),
        role_id: inviteRoleId,
        department_id: inviteDepartmentId || null,
      })
      await load()
      const link = invitation.invite_url
      if (link) {
        setInviteLink(link)
        setPendingLinks((previous) => ({ ...previous, [invitation.id]: link }))
        setNotice("Invitation created. Share the invite link below.")
        return
      }
      setInviteOpen(false)
      setNotice(
        invitation.status === "pending_approval"
          ? "Invitation queued for admin approval."
          : "Invitation sent.",
      )
    } catch (caught) {
      setInviteError(errorMessage(caught))
    } finally {
      setInviteBusy(false)
    }
  }

  const openRole = () => {
    setRoleName("")
    setRoleDescription("")
    setRoleRank("20")
    setRolePermissions(new Set())
    setRoleError(null)
    setRoleOpen(true)
  }

  const submitRole = async () => {
    setRoleBusy(true)
    setRoleError(null)
    try {
      await createRole({
        name: roleName.trim(),
        description: roleDescription.trim(),
        rank: Number(roleRank),
        permissions: [...rolePermissions],
      })
      setRoleOpen(false)
      setNotice("Role created.")
      await load()
    } catch (caught) {
      setRoleError(errorMessage(caught))
    } finally {
      setRoleBusy(false)
    }
  }

  const openDepartment = () => {
    setDepartmentName("")
    setDepartmentDescription("")
    setDepartmentError(null)
    setDepartmentOpen(true)
  }

  const submitDepartment = async () => {
    setDepartmentBusy(true)
    setDepartmentError(null)
    try {
      await createDepartment({
        name: departmentName.trim(),
        description: departmentDescription.trim(),
      })
      setDepartmentOpen(false)
      setNotice("Department created.")
      await load()
    } catch (caught) {
      setDepartmentError(errorMessage(caught))
    } finally {
      setDepartmentBusy(false)
    }
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "members", label: "Members" },
    { key: "roles", label: "Roles & Permissions" },
    { key: "activity", label: "Activity Log" },
    { key: "departments", label: "Departments" },
    { key: "settings", label: "Settings" },
  ]

  const permissionGroups = useMemo(() => {
    const groups = new Map<string, Permission[]>()
    for (const permission of permissionCatalog) {
      const list = groups.get(permission.category) ?? []
      list.push(permission)
      groups.set(permission.category, list)
    }
    return [...groups.entries()]
  }, [permissionCatalog])

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-7">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-5">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#0f172a]">Team</h1>
          <p className="mt-1 text-[14px] text-[#64748b]">
            Manage your team members, roles and permissions. Collaborate to deliver better customer
            support.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={openInvite}
            disabled={!can("team.invite") || inviteRoles.length === 0}
            className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-[#eff6ff] px-4 text-[13.5px] font-medium text-[#2563eb] transition-colors hover:bg-[#dbeafe] disabled:pointer-events-none disabled:opacity-50"
          >
            <UserRoundPlus className="size-4" />
            Invite Member
          </button>
          <button
            onClick={() => setTab("roles")}
            className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-[#0f172a] px-4 text-[13.5px] font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.08)] transition-colors hover:bg-[#1e293b]"
          >
            <Settings2 className="size-4" strokeWidth={2.2} />
            Manage Roles
          </button>
        </div>
      </div>

      {(notice || actionError || loadError) && (
        <div className="mb-4 space-y-2">
          {notice && (
            <div className="flex items-center gap-2 rounded-[10px] border border-[#bbf7d0] bg-[#f0fdf4] px-3.5 py-2.5 text-[12.5px] font-medium text-[#15803d]">
              <Check className="size-4" /> {notice}
            </div>
          )}
          {(actionError || loadError) && (
            <div className="rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[12.5px] text-[#b91c1c]">
              {actionError ?? loadError}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_345px]">
        <div className="min-w-0 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map((kpi, index) => (
              <TeamKpiCard key={kpi.id} kpi={kpi} index={index} />
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={motionDelay(1)}
          >
            <Panel>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8ebf1] px-5 pt-4">
                <div className="flex flex-wrap items-center gap-1" role="tablist">
                  {tabs.map((item) => (
                    <button
                      key={item.key}
                      onClick={() => setTab(item.key)}
                      role="tab"
                      aria-selected={tab === item.key}
                      className={cn(
                        "relative flex items-center gap-1.5 px-2.5 pb-3 pt-1 text-[13px] font-medium transition-colors",
                        "after:absolute after:inset-x-0 after:bottom-[-1px] after:h-[2.5px] after:rounded-full after:bg-[#2563eb] after:transition-opacity",
                        tab === item.key
                          ? "text-[#2563eb] after:opacity-100"
                          : "text-[#64748b] after:opacity-0 hover:text-[#0f172a]",
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 pb-3">
                  <div className="flex h-9 w-[200px] items-center gap-2 rounded-[10px] border border-[#e8ebf1] bg-[#f7f8fb] px-3 transition-colors focus-within:border-[#c7d7f5] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2563eb]/15">
                    <Search className="size-3.5 shrink-0 text-[#94a3b8]" />
                    <input
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value)
                        setPage(1)
                      }}
                      placeholder="Search team..."
                      aria-label="Search team"
                      className="w-full bg-transparent text-[12.5px] text-[#0f172a] outline-none placeholder:text-[#94a3b8]"
                    />
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-[#e2e8f0] bg-white px-3 text-[12.5px] font-medium text-[#334155] transition-colors hover:bg-[#f8fafc] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]/40">
                      <Settings2 className="size-3.5 text-[#64748b]" /> Filters
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="min-w-56">
                      <DropdownMenuLabel>Status</DropdownMenuLabel>
                      {["All", "Online", "Away", "Offline"].map((status) => (
                        <DropdownMenuItem
                          key={status}
                          active={statusFilter === status}
                          onSelect={() => {
                            setStatusFilter(status)
                            setPage(1)
                          }}
                        >
                          {status}
                        </DropdownMenuItem>
                      ))}
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel>Role</DropdownMenuLabel>
                      <DropdownMenuItem
                        active={roleFilter === "All roles"}
                        onSelect={() => {
                          setRoleFilter("All roles")
                          setPage(1)
                        }}
                      >
                        All roles
                      </DropdownMenuItem>
                      {roles.map((role) => (
                        <DropdownMenuItem
                          key={role.id}
                          active={roleFilter === role.id}
                          onSelect={() => {
                            setRoleFilter(role.id)
                            setPage(1)
                          }}
                        >
                          {role.name}
                        </DropdownMenuItem>
                      ))}
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel>Department</DropdownMenuLabel>
                      <DropdownMenuItem
                        active={deptFilter === "All departments"}
                        onSelect={() => {
                          setDeptFilter("All departments")
                          setPage(1)
                        }}
                      >
                        All departments
                      </DropdownMenuItem>
                      {departments.map((department) => (
                        <DropdownMenuItem
                          key={department.id}
                          active={deptFilter === department.id}
                          onSelect={() => {
                            setDeptFilter(department.id)
                            setPage(1)
                          }}
                        >
                          {department.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {loading && (
                <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-[#64748b]">
                  <Loader2 className="size-4 animate-spin" /> Loading team...
                </div>
              )}

              {!loading && tab === "members" && (
                <>
                  {pendingInvitations.length > 0 && (
                    <div className="border-b border-[#eef1f6] bg-[#f8faff] px-5 py-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-[12.5px] font-semibold text-[#0f172a]">
                          Pending invitations
                        </p>
                        <Badge tone="blue">{pendingInvitations.length}</Badge>
                      </div>
                      <div className="mt-2 space-y-1.5">
                        {pendingInvitations.map((invitation) => (
                          <div
                            key={invitation.id}
                            className="flex flex-wrap items-center gap-2 rounded-[9px] border border-[#e8ebf1] bg-white px-3 py-2"
                          >
                            <Mail className="size-3.5 text-[#94a3b8]" />
                            <span className="min-w-0 flex-1 truncate text-[12.5px] text-[#334155]">
                              {invitation.email}
                            </span>
                            <span className="text-[11.5px] text-[#94a3b8]">{invitation.role}</span>
                            <Badge
                              tone={invitation.status === "pending_approval" ? "orange" : "gray"}
                            >
                              {invitation.status === "pending_approval"
                                ? "Needs approval"
                                : "Sent"}
                            </Badge>
                            {pendingLinks[invitation.id] && (
                              <button
                                onClick={() => void copyInviteLink(pendingLinks[invitation.id])}
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-[#e2e8f0] bg-white px-2 text-[11.5px] font-medium text-[#334155] hover:bg-[#f8fafc]"
                              >
                                <Copy className="size-3" />
                                Link
                              </button>
                            )}
                            {invitation.status === "pending_approval" && can("team.invite") && (
                              <button
                                onClick={() =>
                                  void perform(
                                    `approve-${invitation.id}`,
                                    async () => {
                                      const approved = await approveInvitation(invitation.id)
                                      if (approved.invite_url) {
                                        setPendingLinks((previous) => ({
                                          ...previous,
                                          [approved.id]: approved.invite_url as string,
                                        }))
                                        try {
                                          await navigator.clipboard.writeText(approved.invite_url)
                                        } catch {
                                          // The link remains available in the pending list.
                                        }
                                      }
                                    },
                                    "Invitation approved. Share the link with the invitee.",
                                  )
                                }
                                disabled={busy === `approve-${invitation.id}`}
                                className="inline-flex h-7 items-center gap-1 rounded-md bg-[#eff6ff] px-2 text-[11.5px] font-medium text-[#2563eb] hover:bg-[#dbeafe] disabled:opacity-50"
                              >
                                {busy === `approve-${invitation.id}` && (
                                  <Loader2 className="size-3 animate-spin" />
                                )}
                                Approve
                              </button>
                            )}
                            {can("team.invite") && (
                              <button
                                onClick={() =>
                                  void perform(
                                    `revoke-${invitation.id}`,
                                    async () => {
                                      await revokeInvitation(invitation.id)
                                    },
                                    "Invitation revoked.",
                                  )
                                }
                                disabled={busy === `revoke-${invitation.id}`}
                                className="inline-flex h-7 items-center rounded-md px-2 text-[11.5px] font-medium text-[#b91c1c] hover:bg-[#fef2f2] disabled:opacity-50"
                              >
                                Revoke
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-[#eef1f6] text-[12px] font-medium text-[#94a3b8]">
                          <th className="py-3 pl-5 font-medium">Name</th>
                          <th className="py-3 font-medium">Role</th>
                          <th className="py-3 font-medium">Department</th>
                          <th className="py-3 font-medium">Status</th>
                          <th className="py-3 font-medium">Last Active</th>
                          <th className="py-3 font-medium">Joined</th>
                          <th className="py-3 pr-5 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((member) => {
                          const role = roleLookup.get(member.role_id)
                          return (
                            <MemberRow
                              key={member.id}
                              member={member}
                              roleLabel={role?.name ?? member.role}
                              canManage={
                                can("team.member.update") &&
                                member.user_id !== user.id &&
                                member.role_rank < currentRole.rank
                              }
                              canRemove={
                                can("team.member.remove") &&
                                member.user_id !== user.id &&
                                member.role_rank < currentRole.rank
                              }
                              assignableRoles={inviteRoles.filter(
                                (candidate) =>
                                  candidate.id !== member.role_id &&
                                  candidate.rank < currentRole.rank,
                              )}
                              busy={busy}
                              onRole={(roleId) =>
                                void perform(
                                  `role-${member.id}`,
                                  async () => {
                                    await updateMember(member.id, { role_id: roleId })
                                  },
                                  "Member role updated.",
                                )
                              }
                              onRemove={() =>
                                void perform(
                                  `remove-${member.id}`,
                                  async () => {
                                    await removeMember(member.id)
                                  },
                                  "Member removed from workspace.",
                                )
                              }
                            />
                          )
                        })}
                        {rows.length === 0 && (
                          <tr>
                            <td
                              colSpan={7}
                              className="py-10 text-center text-[13px] text-[#94a3b8]"
                            >
                              No members match your filters.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef1f6] px-5 py-3.5">
                    <p className="text-[12.5px] text-[#94a3b8]">
                      Showing {filtered.length === 0 ? 0 : (safePage - 1) * perPage + 1} to{" "}
                      {Math.min(safePage * perPage, filtered.length)} of {filtered.length} members
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        aria-label="Previous page"
                        disabled={safePage <= 1}
                        onClick={() => setPage((value) => Math.max(1, value - 1))}
                        className="flex size-8 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#64748b] transition-colors hover:bg-[#f1f5f9] disabled:pointer-events-none disabled:opacity-40"
                      >
                        <ChevronLeft className="size-4" />
                      </button>
                      {Array.from({ length: pageCount }, (_, index) => index + 1).map((value) => (
                        <button
                          key={value}
                          onClick={() => setPage(value)}
                          className={cn(
                            "flex size-8 items-center justify-center rounded-lg text-[12.5px] font-medium transition-colors",
                            value === safePage
                              ? "bg-[#2563eb] text-white"
                              : "text-[#475569] hover:bg-[#f1f5f9]",
                          )}
                        >
                          {value}
                        </button>
                      ))}
                      <button
                        aria-label="Next page"
                        disabled={safePage >= pageCount}
                        onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
                        className="flex size-8 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#64748b] transition-colors hover:bg-[#f1f5f9] disabled:pointer-events-none disabled:opacity-40"
                      >
                        <ChevronRight className="size-4" />
                      </button>
                      <SelectMenu
                        value={`${perPage} per page`}
                        options={["10 per page", "25 per page", "50 per page"]}
                        onChange={(value) => {
                          setPerPage(Number.parseInt(value, 10))
                          setPage(1)
                        }}
                        className="ml-2 h-8.5 text-[12.5px]"
                      />
                    </div>
                  </div>
                </>
              )}

              {!loading && tab === "roles" && (
                <>
                  <div className="flex items-center justify-between border-b border-[#eef1f6] px-5 py-3">
                    <p className="text-[12.5px] text-[#64748b]">
                      Roles define what members can see and do. Custom roles rank below your own
                      role.
                    </p>
                    {can("team.role.manage") && (
                      <button
                        onClick={openRole}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#eff6ff] px-3 text-[12px] font-medium text-[#2563eb] hover:bg-[#dbeafe]"
                      >
                        <Plus className="size-3.5" /> New role
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-4 px-5 py-5 lg:grid-cols-2">
                    {roles.map((role) => (
                      <RoleCard
                        key={role.id}
                        role={role}
                        canDelete={
                          can("team.role.manage") &&
                          !role.is_system &&
                          role.member_count === 0
                        }
                        deleting={busy === `role-delete-${role.id}`}
                        onDelete={() =>
                          void perform(
                            `role-delete-${role.id}`,
                            async () => {
                              await deleteRole(role.id)
                            },
                            "Role deleted.",
                          )
                        }
                      />
                    ))}
                  </div>
                </>
              )}

              {!loading && tab === "activity" && (
                <div className="px-5 py-3">
                  {activityRows.map((entry) => {
                    const { Icon, cls } = auditIcon(entry.action)
                    return (
                      <div
                        key={entry.id}
                        className="flex items-center gap-3 border-b border-[#eef1f6] px-1 py-3.5 last:border-b-0"
                      >
                        <span
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-[10px]",
                            cls,
                          )}
                        >
                          <Icon className="size-4.5" strokeWidth={2} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-semibold text-[#0f172a]">
                            {describeAudit(entry)}
                          </span>
                          <span className="block truncate text-[11.5px] text-[#94a3b8]">
                            {humanizeKey(entry.action)}
                          </span>
                        </span>
                        <span className="shrink-0 text-[11px] text-[#94a3b8]">
                          {formatTimestamp(entry.created_at)}
                        </span>
                      </div>
                    )
                  })}
                  {activityRows.length === 0 && (
                    <p className="py-8 text-center text-[13px] text-[#94a3b8]">
                      {can("team.audit.view")
                        ? "No activity found."
                        : "You do not have permission to view the audit log."}
                    </p>
                  )}
                </div>
              )}

              {!loading && tab === "departments" && (
                <>
                  <div className="flex items-center justify-between border-b border-[#eef1f6] px-5 py-3">
                    <p className="text-[12.5px] text-[#64748b]">
                      Group teammates by function and route conversations to the right team.
                    </p>
                    {can("team.department.manage") && (
                      <button
                        onClick={openDepartment}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#eff6ff] px-3 text-[12px] font-medium text-[#2563eb] hover:bg-[#dbeafe]"
                      >
                        <Plus className="size-3.5" /> New department
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-4 px-5 py-5 sm:grid-cols-2 xl:grid-cols-3">
                    {departments.map((department) => {
                      const people = departmentMembers(department)
                      return (
                        <div
                          key={department.id}
                          className="rounded-[14px] border border-[#e8ebf1] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <h3 className="text-[14px] font-semibold text-[#0f172a]">
                              {department.name}
                            </h3>
                            <div className="flex items-center gap-1.5">
                              <Badge tone="blue">
                                {department.member_count}{" "}
                                {department.member_count === 1 ? "member" : "members"}
                              </Badge>
                              {can("team.department.manage") && (
                                <button
                                  aria-label={`Delete ${department.name}`}
                                  onClick={() =>
                                    void perform(
                                      `dept-delete-${department.id}`,
                                      async () => {
                                        await deleteDepartment(department.id)
                                      },
                                      "Department deleted.",
                                    )
                                  }
                                  disabled={busy === `dept-delete-${department.id}`}
                                  className="flex size-6 items-center justify-center rounded-md text-[#94a3b8] hover:bg-[#fef2f2] hover:text-[#dc2626] disabled:opacity-40"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          {department.description && (
                            <p className="mt-1 text-[11.5px] text-[#94a3b8]">
                              {department.description}
                            </p>
                          )}
                          <div className="mt-3 space-y-2">
                            {people.slice(0, 4).map((member) => (
                              <div key={member.id} className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    "flex size-6.5 items-center justify-center rounded-full text-[10px] font-bold",
                                    toneFor(member.email),
                                  )}
                                >
                                  {getInitials(member.name)}
                                </span>
                                <span className="truncate text-[12.5px] text-[#475569]">
                                  {member.name}
                                </span>
                                <span
                                  className={cn(
                                    "ml-auto size-1.5 shrink-0 rounded-full",
                                    memberPresence(member).dot,
                                  )}
                                />
                              </div>
                            ))}
                            {people.length === 0 && (
                              <p className="text-[11.5px] text-[#94a3b8]">No members yet.</p>
                            )}
                            {people.length > 4 && (
                              <p className="text-[11.5px] text-[#94a3b8]">
                                +{people.length - 4} more
                              </p>
                            )}
                          </div>
                        </div>
                      )
                    })}
                    {departments.length === 0 && (
                      <p className="col-span-full py-8 text-center text-[13px] text-[#94a3b8]">
                        No departments yet.
                      </p>
                    )}
                  </div>
                </>
              )}

              {!loading && tab === "settings" && (
                <div className="px-5 py-3">
                  {teamSettingRows.map((setting) => (
                    <div
                      key={setting.key}
                      className="flex items-center justify-between gap-4 border-b border-[#eef1f6] py-4 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-semibold text-[#0f172a]">
                          {setting.title}
                        </p>
                        <p className="mt-0.5 text-[12px] text-[#94a3b8]">{setting.sub}</p>
                      </div>
                      <span
                        className={cn(
                          !can("team.settings.manage") && "pointer-events-none opacity-50",
                        )}
                      >
                        <Switch
                          checked={Boolean(teamSettings[setting.key])}
                          onCheckedChange={(value) =>
                            void perform(
                              `setting-${setting.key}`,
                              async () => {
                                await updateTeamSettings({ [setting.key]: value })
                              },
                              "Team settings updated.",
                            )
                          }
                          ariaLabel={setting.title}
                        />
                      </span>
                    </div>
                  ))}
                  {!can("team.settings.manage") && (
                    <p className="pb-3 pt-2 text-[11.5px] text-[#94a3b8]">
                      Only admins and owners can change team settings.
                    </p>
                  )}
                </div>
              )}
            </Panel>
          </motion.div>
        </div>

        <div className="min-w-0 space-y-5">
          <DistributionCard distribution={distribution} total={members.length} />
          <RolesCard roles={roles} onManage={() => setTab("roles")} />
          <RecentActivityCard logs={auditLogs.slice(0, 5)} />
        </div>
      </div>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent
          title="Invite teammate"
          description="Send an invitation to join this workspace. Admin approval may be required first."
        >
          <div className="space-y-3.5">
            {inviteError && (
              <p className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] text-[#b91c1c]">
                {inviteError}
              </p>
            )}
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">
                Email address
              </span>
              <input
                type="email"
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                placeholder="teammate@company.com"
                className="h-10 w-full rounded-[10px] border border-[#e2e8f0] px-3 text-[13px] outline-none focus:border-[#c7d7f5] focus:ring-2 focus:ring-[#2563eb]/15"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">Role</span>
                <select
                  value={inviteRoleId}
                  onChange={(event) => setInviteRoleId(event.target.value)}
                  className="h-10 w-full rounded-[10px] border border-[#e2e8f0] bg-white px-3 text-[13px] outline-none focus:border-[#c7d7f5]"
                >
                  {inviteRoles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">
                  Department
                </span>
                <select
                  value={inviteDepartmentId}
                  onChange={(event) => setInviteDepartmentId(event.target.value)}
                  className="h-10 w-full rounded-[10px] border border-[#e2e8f0] bg-white px-3 text-[13px] outline-none focus:border-[#c7d7f5]"
                >
                  <option value="">No department</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {inviteLink && (
              <div className="rounded-[10px] border border-[#dbeafe] bg-[#f8faff] p-3">
                <p className="text-[12px] font-medium text-[#334155]">Invitation link</p>
                <p className="mt-0.5 text-[11.5px] text-[#64748b]">
                  Email may be unavailable locally. Share this link with the invitee instead.
                </p>
                <div className="mt-2 flex gap-2">
                  <input
                    readOnly
                    value={inviteLink}
                    onFocus={(event) => event.currentTarget.select()}
                    className="h-9 min-w-0 flex-1 rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-[11.5px] text-[#334155] outline-none"
                  />
                  <button
                    onClick={() => void copyInviteLink()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[12px] font-medium text-[#334155] hover:bg-[#f8fafc]"
                  >
                    <Copy className="size-3.5" />
                    Copy
                  </button>
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setInviteOpen(false)}
                className="h-9 rounded-lg border border-[#e2e8f0] px-3.5 text-[12.5px] font-medium text-[#475569] hover:bg-[#f8fafc]"
              >
                {inviteLink ? "Done" : "Cancel"}
              </button>
              {!inviteLink && (
                <button
                  onClick={() => void submitInvite()}
                  disabled={inviteBusy || !inviteEmail.trim()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                >
                  {inviteBusy && <Loader2 className="size-3.5 animate-spin" />}
                  Send invitation
                </button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={roleOpen} onOpenChange={setRoleOpen}>
        <DialogContent
          title="Create custom role"
          description="Build a role from explicit permissions. It will rank below your own role."
          className="max-h-[85vh] max-w-2xl overflow-y-auto"
        >
          <div className="space-y-4">
            {roleError && (
              <p className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] text-[#b91c1c]">
                {roleError}
              </p>
            )}
            <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-3">
              <label className="block">
                <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">
                  Role name
                </span>
                <input
                  value={roleName}
                  onChange={(event) => setRoleName(event.target.value)}
                  placeholder="Escalation specialist"
                  className="h-10 w-full rounded-[10px] border border-[#e2e8f0] px-3 text-[13px] outline-none focus:border-[#c7d7f5]"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">Rank</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={roleRank}
                  onChange={(event) => setRoleRank(event.target.value)}
                  className="h-10 w-full rounded-[10px] border border-[#e2e8f0] px-3 text-[13px] outline-none focus:border-[#c7d7f5]"
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">
                Description
              </span>
              <input
                value={roleDescription}
                onChange={(event) => setRoleDescription(event.target.value)}
                placeholder="What this role is responsible for"
                className="h-10 w-full rounded-[10px] border border-[#e2e8f0] px-3 text-[13px] outline-none focus:border-[#c7d7f5]"
              />
            </label>
            <div>
              <p className="mb-2 text-[12.5px] font-medium text-[#334155]">Permissions</p>
              <div className="max-h-64 space-y-3 overflow-y-auto rounded-[10px] border border-[#e8ebf1] p-3">
                {permissionGroups.map(([category, permissions]) => (
                  <div key={category}>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                      {category}
                    </p>
                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {permissions.map((permission) => {
                        const checked = rolePermissions.has(permission.key)
                        return (
                          <label
                            key={permission.key}
                            className="flex cursor-pointer items-start gap-2 rounded-md px-1.5 py-1 text-[12px] text-[#334155] hover:bg-[#f8fafc]"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setRolePermissions((current) => {
                                  const next = new Set(current)
                                  if (next.has(permission.key)) next.delete(permission.key)
                                  else next.add(permission.key)
                                  return next
                                })
                              }
                              className="mt-0.5 size-3.5 accent-[#2563eb]"
                            />
                            <span>
                              <span className="block font-medium">
                                {humanizeKey(permission.key.split(".").at(-1) ?? permission.key)}
                              </span>
                              <span className="block text-[11px] text-[#94a3b8]">
                                {permission.description}
                              </span>
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                ))}
                {permissionCatalog.length === 0 && (
                  <p className="py-4 text-center text-[12px] text-[#94a3b8]">
                    Permission catalog unavailable.
                  </p>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRoleOpen(false)}
                className="h-9 rounded-lg border border-[#e2e8f0] px-3.5 text-[12.5px] font-medium text-[#475569] hover:bg-[#f8fafc]"
              >
                Cancel
              </button>
              <button
                onClick={() => void submitRole()}
                disabled={roleBusy || roleName.trim().length < 2}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
              >
                {roleBusy && <Loader2 className="size-3.5 animate-spin" />}
                Create role
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={departmentOpen} onOpenChange={setDepartmentOpen}>
        <DialogContent
          title="Create department"
          description="Departments help group teammates and route work to the right people."
        >
          <div className="space-y-3.5">
            {departmentError && (
              <p className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] text-[#b91c1c]">
                {departmentError}
              </p>
            )}
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">Name</span>
              <input
                value={departmentName}
                onChange={(event) => setDepartmentName(event.target.value)}
                placeholder="Customer Success"
                className="h-10 w-full rounded-[10px] border border-[#e2e8f0] px-3 text-[13px] outline-none focus:border-[#c7d7f5]"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">
                Description
              </span>
              <input
                value={departmentDescription}
                onChange={(event) => setDepartmentDescription(event.target.value)}
                placeholder="Optional"
                className="h-10 w-full rounded-[10px] border border-[#e2e8f0] px-3 text-[13px] outline-none focus:border-[#c7d7f5]"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDepartmentOpen(false)}
                className="h-9 rounded-lg border border-[#e2e8f0] px-3.5 text-[12.5px] font-medium text-[#475569] hover:bg-[#f8fafc]"
              >
                Cancel
              </button>
              <button
                onClick={() => void submitDepartment()}
                disabled={departmentBusy || departmentName.trim().length < 2}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
              >
                {departmentBusy && <Loader2 className="size-3.5 animate-spin" />}
                Create department
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function TeamKpiCard({
  kpi,
  index,
}: {
  kpi: {
    id: string
    title: string
    value: number
    sub: string
    tone: keyof typeof kpiTones
    sparkline: number[]
  }
  index: number
}) {
  const tone = kpiTones[kpi.tone]
  const Icon = tone.Icon
  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={motionDelay(index)}
      whileHover={{ y: -2 }}
      className="rounded-[14px] border border-[#e8ebf1] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow duration-200 hover:shadow-[0_8px_24px_-6px_rgba(15,23,42,0.1)]"
    >
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-[10px]",
            tone.iconBg,
          )}
        >
          <Icon className="size-4.5" strokeWidth={2} />
        </span>
        <h3 className="text-[13.5px] font-medium text-[#475569]">{kpi.title}</h3>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[27px] font-bold leading-none tracking-[-0.02em] text-[#0f172a]">
            {kpi.value}
          </p>
          <p className="mt-2.5 text-[12px] font-medium text-[#94a3b8]">{kpi.sub}</p>
        </div>
        <svg viewBox="0 0 80 36" className="h-9 w-20 shrink-0" fill="none" aria-hidden>
          <polyline
            points={kpi.sparkline
              .map(
                (value, pointIndex) =>
                  `${(pointIndex / Math.max(1, kpi.sparkline.length - 1)) * 78 + 1},${
                    34 -
                    ((value - Math.min(...kpi.sparkline)) /
                      Math.max(0.001, Math.max(...kpi.sparkline) - Math.min(...kpi.sparkline))) *
                      30
                  }`,
              )
              .join(" ")}
            stroke={tone.stroke}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.85}
          />
        </svg>
      </div>
    </motion.article>
  )
}

function MemberRow({
  member,
  roleLabel,
  canManage,
  canRemove,
  assignableRoles,
  busy,
  onRole,
  onRemove,
}: {
  member: Member
  roleLabel: string
  canManage: boolean
  canRemove: boolean
  assignableRoles: Role[]
  busy: string | null
  onRole: (roleId: string) => void
  onRemove: () => void
}) {
  const presence = memberPresence(member)
  return (
    <tr className="border-b border-[#f1f5f9] text-[13px] transition-colors last:border-b-0 hover:bg-[#f8fafc]">
      <td className="py-3 pl-5">
        <span className="flex items-center gap-3">
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full text-[11.5px] font-bold",
              toneFor(member.email),
            )}
          >
            {getInitials(member.name)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-semibold text-[#0f172a]">
              {member.name}
            </span>
            <span className="block truncate text-[11.5px] text-[#94a3b8]">{member.email}</span>
          </span>
        </span>
      </td>
      <td className="py-3">
        <span
          className={cn(
            "inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap",
            roleTone(member.role_rank),
          )}
        >
          {roleLabel}
        </span>
      </td>
      <td className="whitespace-nowrap py-3 text-[#475569]">{member.department ?? "—"}</td>
      <td className="py-3">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium",
            presence.badge,
          )}
        >
          <span className={cn("size-1.5 rounded-full", presence.dot)} />
          {presence.label}
        </span>
      </td>
      <td className="whitespace-nowrap py-3 text-[#475569]">
        {formatTimestamp(member.last_active_at)}
      </td>
      <td className="whitespace-nowrap py-3 text-[#475569]">{formatDate(member.joined_at)}</td>
      <td className="py-3 pr-5">
        <span className="flex justify-end">
          {(canManage || canRemove) && (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Actions for ${member.name}`}
                className="flex size-8 items-center justify-center rounded-lg border border-[#eef1f6] text-[#94a3b8] transition-colors hover:bg-[#f1f5f9] hover:text-[#475569] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]/40"
              >
                {busy === `role-${member.id}` || busy === `remove-${member.id}` ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <MoreVertical className="size-4" />
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {canManage && (
                  <>
                    <DropdownMenuLabel>Change role</DropdownMenuLabel>
                    {assignableRoles.map((role) => (
                      <DropdownMenuItem key={role.id} onSelect={() => onRole(role.id)}>
                        <span className={cn("size-2 rounded-full", roleTone(role.rank))} />
                        {role.name}
                      </DropdownMenuItem>
                    ))}
                    {assignableRoles.length === 0 && (
                      <div className="px-2.5 py-2 text-[12.5px] text-[#94a3b8]">
                        No assignable roles
                      </div>
                    )}
                  </>
                )}
                {canRemove && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={onRemove}
                      className="text-[#dc2626] data-[highlighted]:bg-[#fef2f2] data-[highlighted]:text-[#dc2626]"
                    >
                      <Trash2 className="size-3.5" /> Remove from workspace
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </span>
      </td>
    </tr>
  )
}

function RoleCard({
  role,
  canDelete,
  deleting,
  onDelete,
}: {
  role: Role
  canDelete: boolean
  deleting: boolean
  onDelete: () => void
}) {
  const { Icon, cls } = roleIcon(role)
  return (
    <div className="rounded-[14px] border border-[#e8ebf1] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex items-center gap-3">
        <span className={cn("flex size-10 items-center justify-center rounded-[11px]", cls)}>
          <Icon className="size-5" strokeWidth={1.9} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[14px] font-semibold text-[#0f172a]">{role.name}</h3>
            <Badge tone="gray">{role.member_count} members</Badge>
            {!role.is_system && <Badge tone="purple">Custom</Badge>}
          </div>
          <p className="mt-0.5 truncate text-[12px] text-[#64748b]">
            {role.description || "No description"}
          </p>
        </div>
        {canDelete && (
          <button
            aria-label={`Delete ${role.name}`}
            onClick={onDelete}
            disabled={deleting}
            className="flex size-8 items-center justify-center rounded-lg border border-[#e2e8f0] text-[#94a3b8] transition-colors hover:bg-[#fef2f2] hover:text-[#dc2626] disabled:opacity-50"
          >
            {deleting ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {role.permissions.slice(0, 6).map((permission) => (
          <span
            key={permission}
            className="rounded-full bg-[#f8fafc] px-2.5 py-1 text-[11.5px] font-medium text-[#475569] ring-1 ring-[#e8ebf1]"
          >
            {humanizeKey(permission)}
          </span>
        ))}
        {role.permissions.length > 6 && (
          <span className="rounded-full bg-[#f8fafc] px-2.5 py-1 text-[11.5px] font-medium text-[#94a3b8] ring-1 ring-[#e8ebf1]">
            +{role.permissions.length - 6} more
          </span>
        )}
      </div>
    </div>
  )
}

function DistributionCard({
  distribution,
  total,
}: {
  distribution: { label: string; value: number; color: string; pct: number }[]
  total: number
}) {
  const slices = distribution.flatMap((item) =>
    item.value > 0 ? [{ name: item.label, value: item.value, color: item.color }] : [],
  )
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={motionDelay(0)}
    >
      <Panel className="px-5 pb-5 pt-5">
        <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">
          Team Distribution
        </h2>
        <div className="mt-3 flex items-center gap-4">
          <div className="relative h-[132px] w-[132px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices.length > 0 ? slices : [{ name: "No members", value: 1, color: "#e2e8f0" }]}
                  dataKey="value"
                  innerRadius={44}
                  outerRadius={62}
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={2}
                  stroke="none"
                  animationDuration={900}
                >
                  {(slices.length > 0
                    ? slices
                    : [{ name: "No members", value: 1, color: "#e2e8f0" }]
                  ).map((slice) => (
                    <Cell key={slice.name} fill={slice.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[20px] font-bold tracking-[-0.02em] text-[#0f172a]">
                {total}
              </span>
              <span className="text-[10.5px] text-[#94a3b8]">Members</span>
            </span>
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            {distribution.map((slice) => (
              <div key={slice.label} className="flex items-center gap-2 text-[12px]">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="min-w-0 flex-1 truncate text-[#475569]">{slice.label}</span>
                <span className="font-semibold text-[#0f172a]">{slice.value}</span>
                <span className="w-9 text-right text-[#94a3b8]">({slice.pct}%)</span>
              </div>
            ))}
            {distribution.length === 0 && (
              <p className="text-[12px] text-[#94a3b8]">No members yet.</p>
            )}
          </div>
        </div>
      </Panel>
    </motion.div>
  )
}

function RolesCard({ roles, onManage }: { roles: Role[]; onManage: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={motionDelay(1)}
    >
      <Panel>
        <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
          <div>
            <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">
              Roles
            </h2>
            <p className="mt-0.5 text-[12px] text-[#94a3b8]">Manage roles and permissions</p>
          </div>
          <button
            onClick={onManage}
            className="rounded-full bg-[#eff6ff] px-3 py-1.5 text-[12px] font-medium text-[#2563eb] transition-colors hover:bg-[#dbeafe]"
          >
            Manage Roles
          </button>
        </div>
        <div className="px-3.5 pb-4">
          {roles.map((role) => {
            const { Icon, cls } = roleIcon(role)
            return (
              <div
                key={role.id}
                className="flex items-center gap-3 rounded-[12px] px-1.5 py-2.5 transition-colors hover:bg-[#f8fafc]"
              >
                <span
                  className={cn(
                    "relative flex size-9 shrink-0 items-center justify-center rounded-[10px]",
                    cls,
                  )}
                >
                  <Icon className="size-4.5" strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#0f172a]">
                  {role.name}
                </span>
                <span className="shrink-0 text-[12px] text-[#94a3b8]">
                  {role.member_count} {role.member_count === 1 ? "member" : "members"}
                </span>
                <ChevronRight className="size-4 shrink-0 text-[#cbd5e1]" />
              </div>
            )
          })}
        </div>
      </Panel>
    </motion.div>
  )
}

function RecentActivityCard({ logs }: { logs: AuditLog[] }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={motionDelay(2)}
    >
      <Panel>
        <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
          <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">
            Recent Activity
          </h2>
        </div>
        <div className="px-3.5 pb-4">
          {logs.map((entry) => {
            const { Icon, cls } = auditIcon(entry.action)
            return (
              <div
                key={entry.id}
                className="flex items-center gap-3 rounded-[12px] px-1.5 py-2.5 transition-colors hover:bg-[#f8fafc]"
              >
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full",
                    cls,
                  )}
                >
                  <Icon className="size-4" strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-[#0f172a]">
                    {describeAudit(entry)}
                  </span>
                  <span className="block truncate text-[11.5px] text-[#94a3b8]">
                    {humanizeKey(entry.action)}
                  </span>
                </span>
                <span className="shrink-0 whitespace-nowrap text-[11px] text-[#94a3b8]">
                  {formatTimestamp(entry.created_at)}
                </span>
              </div>
            )
          })}
          {logs.length === 0 && (
            <p className="px-1.5 py-4 text-[12px] text-[#94a3b8]">No recent activity.</p>
          )}
        </div>
      </Panel>
    </motion.div>
  )
}

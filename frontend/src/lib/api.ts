import type {
  AcceptInvitationResult,
  ApiOrganization,
  AuditLog,
  AuditLogList,
  Department,
  Invitation,
  InvitationList,
  MeResponse,
  Member,
  MemberList,
  PageMeta,
  Permission,
  PlanInfo,
  Role,
  SettingsEnvelope,
  SettingsSection,
  TeamOverview,
  TeamSettings,
  TokenResponse,
} from "@/lib/api-types"

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors: { field: string; message: string }[]

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors: { field: string; message: string }[] = [],
  ) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

let accessToken: string | null = "demo-access-token"

export function getAccessToken(): string | null {
  return accessToken
}

export function setUnauthorizedHandler(_handler: (() => void) | null): void {
  // No-op in mock mode.
}

export async function refreshSession(): Promise<string> {
  accessToken = "demo-access-token"
  return accessToken
}

export function clearAccessToken(): void {
  accessToken = null
}

function daysAgoIso(days: number, hoursOffset = 0): string {
  const date = new Date()
  date.setDate(date.getDate() - days)
  date.setHours(date.getHours() - hoursOffset)
  return date.toISOString()
}

let currentOrg: ApiOrganization = {
  id: "resolvex",
  name: "ResolveX",
  slug: "resolvex",
  industry: "AI Customer Support",
  plan: "enterprise",
  plan_status: "active",
  trial_ends_at: null,
}

const mockUser = {
  id: "demo-user-1",
  full_name: "Pritam Ghosh",
  email: "demo@resolvex.ai",
  avatar_url: null,
  email_verified: true,
  status: "active",
}

let mockRoles: Role[] = [
  {
    id: "role-owner",
    key: "owner",
    name: "Owner",
    description: "Full administrative access across workspace, billing, and security.",
    rank: 100,
    is_system: true,
    is_owner: true,
    permissions: ["*"],
    member_count: 1,
  },
  {
    id: "role-admin",
    key: "admin",
    name: "Admin",
    description: "Manage team members, AI agents, knowledge bases, and integrations.",
    rank: 80,
    is_system: true,
    is_owner: false,
    permissions: [
      "team:read",
      "team:manage",
      "agents:read",
      "agents:manage",
      "kb:manage",
      "conversations:manage",
      "settings:manage",
    ],
    member_count: 1,
  },
  {
    id: "role-supervisor",
    key: "supervisor",
    name: "Supervisor",
    description: "Monitor live queues, handle escalations, and review agent performance.",
    rank: 60,
    is_system: false,
    is_owner: false,
    permissions: ["team:read", "agents:read", "conversations:manage", "kb:read"],
    member_count: 1,
  },
  {
    id: "role-agent",
    key: "agent",
    name: "Support Agent",
    description: "Handle customer conversations, handoffs, and tickets.",
    rank: 40,
    is_system: true,
    is_owner: false,
    permissions: ["conversations:manage", "kb:read"],
    member_count: 2,
  },
]

const mockPermissions: Permission[] = [
  { key: "team:read", category: "Team", description: "View team members, roles, and departments" },
  { key: "team:manage", category: "Team", description: "Invite, update, and remove team members" },
  { key: "agents:read", category: "AI Agents", description: "View AI agent configurations and analytics" },
  { key: "agents:manage", category: "AI Agents", description: "Create, edit, publish, and toggle AI agents" },
  { key: "kb:read", category: "Knowledge Base", description: "Search and view knowledge base documents" },
  { key: "kb:manage", category: "Knowledge Base", description: "Upload, edit, and index knowledge documents" },
  { key: "conversations:manage", category: "Support", description: "Reply to, take over, and resolve conversations" },
  { key: "settings:manage", category: "Settings", description: "Modify organization and security settings" },
]

let mockDepartments: Department[] = [
  { id: "dept-support", name: "Customer Support", description: "Frontline chat and voice escalations", member_count: 2 },
  { id: "dept-tech", name: "CNC Technical", description: "Hardware diagnostics and warranty claims", member_count: 2 },
  { id: "dept-ops", name: "Operations", description: "Quality assurance and team leadership", member_count: 1 },
]

let mockMembers: Member[] = [
  {
    id: "mem-1",
    user_id: "demo-user-1",
    name: "Pritam Ghosh",
    email: "demo@resolvex.ai",
    avatar_url: null,
    role_id: "role-owner",
    role: "Owner",
    role_rank: 100,
    department_id: "dept-ops",
    department: "Operations",
    status: "active",
    presence: "online",
    last_active_at: daysAgoIso(0, 0),
    joined_at: "2024-11-02T09:00:00Z",
  },
  {
    id: "mem-2",
    user_id: "u-2",
    name: "Arjun Nair",
    email: "arjun@woodmastercnc.com",
    avatar_url: null,
    role_id: "role-agent",
    role: "Support Agent",
    role_rank: 40,
    department_id: "dept-support",
    department: "Customer Support",
    status: "active",
    presence: "online",
    last_active_at: daysAgoIso(0, 1),
    joined_at: "2024-12-11T10:30:00Z",
  },
  {
    id: "mem-3",
    user_id: "u-3",
    name: "Riya Sharma",
    email: "riya@woodmastercnc.com",
    avatar_url: null,
    role_id: "role-agent",
    role: "Support Agent",
    role_rank: 40,
    department_id: "dept-support",
    department: "Customer Support",
    status: "active",
    presence: "online",
    last_active_at: daysAgoIso(0, 2),
    joined_at: "2025-01-07T11:15:00Z",
  },
  {
    id: "mem-4",
    user_id: "u-4",
    name: "Siddharth Rao",
    email: "siddharth@woodmastercnc.com",
    avatar_url: null,
    role_id: "role-supervisor",
    role: "Supervisor",
    role_rank: 60,
    department_id: "dept-tech",
    department: "CNC Technical",
    status: "active",
    presence: "away",
    last_active_at: daysAgoIso(0, 4),
    joined_at: "2025-02-21T08:45:00Z",
  },
  {
    id: "mem-5",
    user_id: "u-5",
    name: "Sneha Kapoor",
    email: "sneha@woodmastercnc.com",
    avatar_url: null,
    role_id: "role-admin",
    role: "Admin",
    role_rank: 80,
    department_id: "dept-tech",
    department: "CNC Technical",
    status: "active",
    presence: "offline",
    last_active_at: daysAgoIso(1, 3),
    joined_at: "2025-04-03T14:20:00Z",
  },
]

let mockInvitations: Invitation[] = [
  {
    id: "inv-1",
    email: "vikram.patel@woodmastercnc.com",
    role_id: "role-agent",
    role: "Support Agent",
    department_id: "dept-support",
    department: "Customer Support",
    status: "pending",
    expires_at: daysAgoIso(-7),
    created_at: daysAgoIso(1),
    invited_by_name: "Pritam Ghosh",
    invite_url: "https://app.resolvex.ai/invite/demo-token-1",
  },
  {
    id: "inv-2",
    email: "meera.iyer@woodmastercnc.com",
    role_id: "role-supervisor",
    role: "Supervisor",
    department_id: "dept-tech",
    department: "CNC Technical",
    status: "pending_approval",
    expires_at: daysAgoIso(-5),
    created_at: daysAgoIso(2),
    invited_by_name: "Sneha Kapoor",
    invite_url: "https://app.resolvex.ai/invite/demo-token-2",
  },
]

let mockAuditLogs: AuditLog[] = [
  {
    id: "aud-1",
    action: "agent.published",
    actor_name: "Pritam Ghosh",
    actor_email: "demo@resolvex.ai",
    target_type: "agent",
    target_id: "agent-chat-1",
    details: { version: 4, agent_name: "Aria (Support Chat)" },
    created_at: daysAgoIso(0, 2),
  },
  {
    id: "aud-2",
    action: "member.invited",
    actor_name: "Pritam Ghosh",
    actor_email: "demo@resolvex.ai",
    target_type: "invitation",
    target_id: "inv-1",
    details: { email: "vikram.patel@woodmastercnc.com", role: "Support Agent" },
    created_at: daysAgoIso(1, 1),
  },
  {
    id: "aud-3",
    action: "kb.document_indexed",
    actor_name: "Sneha Kapoor",
    actor_email: "sneha@woodmastercnc.com",
    target_type: "document",
    target_id: "doc-1",
    details: { title: "CNC Pro-X500 Warranty & Service Guide", chunks: 42 },
    created_at: daysAgoIso(2, 5),
  },
  {
    id: "aud-4",
    action: "settings.updated",
    actor_name: "Pritam Ghosh",
    actor_email: "demo@resolvex.ai",
    target_type: "settings",
    target_id: "team",
    details: { auto_assign: true },
    created_at: daysAgoIso(4, 3),
  },
]

let mockSettings: Record<string, Record<string, unknown>> = {
  team: {
    require_admin_approval: true,
    auto_assign: true,
    weekly_digest: true,
    show_online_status: true,
    default_role: "Support Agent",
  },
}

export async function login(_input: { email: string; password: string }): Promise<TokenResponse> {
  accessToken = "demo-access-token"
  return {
    access_token: accessToken,
    token_type: "bearer",
    expires_in: 3600,
    user: mockUser,
    organization: currentOrg,
    role: { id: "role-owner", key: "owner", name: "Owner", rank: 100 },
    permissions: ["*"],
    email_verified: true,
    csrf_token: null,
  }
}

export async function signup(input: {
  full_name: string
  email: string
  password: string
  organization_name: string
  industry?: string
}): Promise<TokenResponse> {
  accessToken = "demo-access-token"
  currentOrg = {
    ...currentOrg,
    name: input.organization_name || currentOrg.name,
    industry: input.industry ?? currentOrg.industry,
  }
  return {
    access_token: accessToken,
    token_type: "bearer",
    expires_in: 3600,
    user: { ...mockUser, full_name: input.full_name || mockUser.full_name, email: input.email || mockUser.email },
    organization: currentOrg,
    role: { id: "role-owner", key: "owner", name: "Owner", rank: 100 },
    permissions: ["*"],
    email_verified: true,
    csrf_token: null,
  }
}

export async function logout(): Promise<void> {
  accessToken = null
}

export async function me(): Promise<MeResponse> {
  return {
    user: mockUser,
    active_organization: currentOrg,
    role: { id: "role-owner", key: "owner", name: "Owner", rank: 100 },
    permissions: ["*"],
    workspaces: [
      {
        organization: currentOrg,
        membership_id: "mem-1",
        role: "Owner",
        role_id: "role-owner",
      },
    ],
  }
}

export async function switchOrganization(orgId: string): Promise<TokenResponse> {
  currentOrg = { ...currentOrg, id: orgId, slug: orgId }
  return login({ email: mockUser.email, password: "" })
}

export async function getOrganization(): Promise<ApiOrganization> {
  return { ...currentOrg }
}

export async function updateOrganization(input: {
  name?: string
  industry?: string
}): Promise<ApiOrganization> {
  currentOrg = {
    ...currentOrg,
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.industry !== undefined ? { industry: input.industry } : {}),
  }
  return { ...currentOrg }
}

export async function getPlan(): Promise<PlanInfo> {
  return {
    plan: "enterprise",
    plan_status: "active",
    trial_ends_at: null,
    seats_used: mockMembers.length,
    seats_limit: 25,
    features: [
      "Unlimited AI chat & voice agents",
      "Custom LiveKit voice pipelines",
      "Enterprise SSO & audit logs",
      "Dedicated knowledge base indexing",
    ],
  }
}

export async function getSettings(): Promise<SettingsEnvelope> {
  return { settings: { ...mockSettings } }
}

export async function getSettingsSection(section: string): Promise<SettingsSection> {
  return { section, values: { ...(mockSettings[section] ?? {}) } }
}

export async function updateSettingsSection(
  section: string,
  values: Record<string, unknown>,
): Promise<SettingsSection> {
  mockSettings[section] = { ...(mockSettings[section] ?? {}), ...values }
  return { section, values: { ...mockSettings[section] } }
}

export async function getOverview(): Promise<TeamOverview> {
  const onlineCount = mockMembers.filter((m) => m.presence === "online").length
  const awayCount = mockMembers.filter((m) => m.presence === "away").length
  const offlineCount = mockMembers.filter((m) => m.presence === "offline").length

  return {
    kpis: {
      total_members: mockMembers.length,
      online_now: onlineCount,
      pending_invites: mockInvitations.length,
      departments: mockDepartments.length,
    },
    role_distribution: mockRoles.map((role) => ({
      key: role.key,
      label: role.name,
      value: mockMembers.filter((m) => m.role_id === role.id).length,
    })),
    department_distribution: mockDepartments.map((dept) => ({
      key: dept.id,
      label: dept.name,
      value: mockMembers.filter((m) => m.department_id === dept.id).length,
    })),
    presence_distribution: [
      { key: "online", label: "Online", value: onlineCount, color: "#22c55e" },
      { key: "away", label: "Away", value: awayCount, color: "#f59e0b" },
      { key: "offline", label: "Offline", value: offlineCount, color: "#94a3b8" },
    ],
  }
}

export async function listMembers(params: {
  page?: number
  per_page?: number
  q?: string
  presence?: string
  status?: string
  role_id?: string
  department_id?: string
} = {}): Promise<MemberList> {
  let items = [...mockMembers]
  if (params.q) {
    const q = params.q.toLowerCase()
    items = items.filter(
      (m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q),
    )
  }
  if (params.presence) items = items.filter((m) => m.presence === params.presence)
  if (params.status) items = items.filter((m) => m.status === params.status)
  if (params.role_id) items = items.filter((m) => m.role_id === params.role_id)
  if (params.department_id) items = items.filter((m) => m.department_id === params.department_id)

  const page = params.page ?? 1
  const perPage = params.per_page ?? 20
  const start = (page - 1) * perPage
  return {
    items: items.slice(start, start + perPage),
    meta: {
      page,
      per_page: perPage,
      total: items.length,
      pages: Math.max(1, Math.ceil(items.length / perPage)),
    },
  }
}

export async function listAllMembers(): Promise<Member[]> {
  return [...mockMembers]
}

export async function updateMember(
  membershipId: string,
  input: { role_id?: string; department_id?: string | null; status?: string; presence?: string },
): Promise<Member> {
  const index = mockMembers.findIndex((m) => m.id === membershipId)
  if (index === -1) throw new ApiError(404, "not_found", "Member not found.")
  const current = mockMembers[index]
  const nextRole = input.role_id ? mockRoles.find((r) => r.id === input.role_id) : undefined
  const nextDept =
    input.department_id === null
      ? null
      : input.department_id
        ? mockDepartments.find((d) => d.id === input.department_id)
        : undefined

  const updated: Member = {
    ...current,
    ...(nextRole ? { role_id: nextRole.id, role: nextRole.name, role_rank: nextRole.rank } : {}),
    ...(input.department_id === null
      ? { department_id: null, department: null }
      : nextDept
        ? { department_id: nextDept.id, department: nextDept.name }
        : {}),
    ...(input.status ? { status: input.status } : {}),
    ...(input.presence ? { presence: input.presence as Member["presence"] } : {}),
  }
  mockMembers[index] = updated
  return updated
}

export async function removeMember(membershipId: string): Promise<void> {
  mockMembers = mockMembers.filter((m) => m.id !== membershipId)
}

export async function listRoles(): Promise<Role[]> {
  return mockRoles.map((role) => ({
    ...role,
    member_count: mockMembers.filter((m) => m.role_id === role.id).length,
  }))
}

export async function listPermissions(): Promise<Permission[]> {
  return [...mockPermissions]
}

export async function createRole(input: {
  name: string
  description?: string
  permissions: string[]
  rank?: number
}): Promise<Role> {
  const role: Role = {
    id: `role-${Date.now()}`,
    key: input.name.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
    name: input.name,
    description: input.description ?? "",
    rank: input.rank ?? 50,
    is_system: false,
    is_owner: false,
    permissions: input.permissions,
    member_count: 0,
  }
  mockRoles = [...mockRoles, role]
  return role
}

export async function deleteRole(roleId: string): Promise<void> {
  mockRoles = mockRoles.filter((r) => r.id !== roleId)
}

export async function listInvitations(): Promise<InvitationList> {
  return { items: [...mockInvitations] }
}

export async function createInvitation(input: {
  email: string
  role_id: string
  department_id?: string | null
}): Promise<Invitation> {
  const role = mockRoles.find((r) => r.id === input.role_id)
  const dept = input.department_id
    ? mockDepartments.find((d) => d.id === input.department_id)
    : undefined
  const invitation: Invitation = {
    id: `inv-${Date.now()}`,
    email: input.email,
    role_id: input.role_id,
    role: role?.name ?? "Support Agent",
    department_id: input.department_id ?? null,
    department: dept?.name ?? null,
    status: "pending",
    expires_at: daysAgoIso(-7),
    created_at: new Date().toISOString(),
    invited_by_name: mockUser.full_name,
    invite_url: `https://app.resolvex.ai/invite/${Date.now()}`,
  }
  mockInvitations = [invitation, ...mockInvitations]
  return invitation
}

export async function approveInvitation(invitationId: string): Promise<Invitation> {
  const index = mockInvitations.findIndex((i) => i.id === invitationId)
  if (index === -1) throw new ApiError(404, "not_found", "Invitation not found.")
  mockInvitations[index] = { ...mockInvitations[index], status: "pending" }
  return mockInvitations[index]
}

export async function revokeInvitation(invitationId: string): Promise<void> {
  mockInvitations = mockInvitations.filter((i) => i.id !== invitationId)
}

export async function acceptInvitation(_token: string): Promise<AcceptInvitationResult> {
  return {
    message: "You have joined the workspace in demo mode.",
    organization: currentOrg,
    role: { id: "role-agent", key: "agent", name: "Support Agent", rank: 40 },
  }
}

export async function listDepartments(): Promise<Department[]> {
  return mockDepartments.map((dept) => ({
    ...dept,
    member_count: mockMembers.filter((m) => m.department_id === dept.id).length,
  }))
}

export async function createDepartment(input: {
  name: string
  description?: string
}): Promise<Department> {
  const dept: Department = {
    id: `dept-${Date.now()}`,
    name: input.name,
    description: input.description ?? "",
    member_count: 0,
  }
  mockDepartments = [...mockDepartments, dept]
  return dept
}

export async function deleteDepartment(departmentId: string): Promise<void> {
  mockDepartments = mockDepartments.filter((d) => d.id !== departmentId)
}

export async function listAuditLogs(params: { page?: number; per_page?: number } = {}): Promise<AuditLogList> {
  const page = params.page ?? 1
  const perPage = params.per_page ?? 20
  const start = (page - 1) * perPage
  return {
    items: mockAuditLogs.slice(start, start + perPage),
    meta: {
      page,
      per_page: perPage,
      total: mockAuditLogs.length,
      pages: Math.max(1, Math.ceil(mockAuditLogs.length / perPage)),
    },
  }
}

export async function listAllAuditLogs(): Promise<AuditLogList["items"]> {
  return [...mockAuditLogs]
}

export async function updateTeamSettings(values: TeamSettings): Promise<TeamSettings> {
  const data = await updateSettingsSection("team", values as unknown as Record<string, unknown>)
  return data.values as TeamSettings
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.fieldErrors.length > 0) {
      return error.fieldErrors.map((item) => item.message).join(" ")
    }
    return error.message
  }
  if (error instanceof Error) return error.message
  return "Something went wrong. Please try again."
}

export type { ApiOrganization, PageMeta }

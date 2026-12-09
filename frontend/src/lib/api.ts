import type {
  AcceptInvitationResult,
  ApiKey,
  ApiKeyWithSecret,
  NotificationList,
  SessionsInfo,
  Webhook,
  WebhookEventType,
  WebhookTestResult,
  WebhookWithSecret,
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
import {
  ApiError,
  clearAccessToken,
  getAccessToken,
  http,
  refreshSession,
  setAccessToken,
  setUnauthorizedHandler,
} from "@/lib/http"

export { ApiError, clearAccessToken, getAccessToken, refreshSession, setUnauthorizedHandler }

/* ---------------------------------------------------------------- auth */

export async function login(input: { email: string; password: string }): Promise<TokenResponse> {
  const session = await http.post<TokenResponse>("/v1/auth/login", input)
  setAccessToken(session.access_token)
  return session
}

export async function signup(input: {
  full_name: string
  email: string
  password: string
  organization_name: string
  industry?: string
}): Promise<TokenResponse> {
  const session = await http.post<TokenResponse>("/v1/auth/signup", input)
  setAccessToken(session.access_token)
  return session
}

export async function logout(): Promise<void> {
  try {
    await http.post<void>("/v1/auth/logout", undefined, { auth: false })
  } finally {
    clearAccessToken()
  }
}

export function me(): Promise<MeResponse> {
  return http.get<MeResponse>("/v1/auth/me")
}

export async function switchOrganization(orgId: string): Promise<TokenResponse> {
  const session = await http.post<TokenResponse>("/v1/auth/switch-org", { org_id: orgId })
  setAccessToken(session.access_token)
  return session
}

/* ---------------------------------------------------------------- organization & settings */

export function getOrganization(): Promise<ApiOrganization> {
  return http.get<ApiOrganization>("/v1/organization")
}

export function updateOrganization(input: { name?: string; industry?: string }): Promise<ApiOrganization> {
  return http.patch<ApiOrganization>("/v1/organization", input)
}

export function getPlan(): Promise<PlanInfo> {
  return http.get<PlanInfo>("/v1/organization/plan")
}

export function getSettings(): Promise<SettingsEnvelope> {
  return http.get<SettingsEnvelope>("/v1/settings")
}

export function getSettingsSection(section: string): Promise<SettingsSection> {
  return http.get<SettingsSection>(`/v1/settings/${encodeURIComponent(section)}`)
}

export function updateSettingsSection(
  section: string,
  values: Record<string, unknown>,
): Promise<SettingsSection> {
  return http.patch<SettingsSection>(`/v1/settings/${encodeURIComponent(section)}`, values)
}

export async function updateTeamSettings(values: TeamSettings): Promise<TeamSettings> {
  const data = await updateSettingsSection("team", values as unknown as Record<string, unknown>)
  return data.values as TeamSettings
}

/* ---------------------------------------------------------------- team */

export function getOverview(): Promise<TeamOverview> {
  return http.get<TeamOverview>("/v1/team/overview")
}

export function listMembers(
  params: {
    page?: number
    per_page?: number
    q?: string
    presence?: string
    status?: string
    role_id?: string
    department_id?: string
  } = {},
): Promise<MemberList> {
  return http.get<MemberList>("/v1/team/members", { query: params })
}

export async function listAllMembers(): Promise<Member[]> {
  return (await listMembers({ per_page: 200 })).items
}

export function updateMember(
  membershipId: string,
  input: { role_id?: string; department_id?: string | null; status?: string; presence?: string },
): Promise<Member> {
  return http.patch<Member>(`/v1/team/members/${membershipId}`, input)
}

export function removeMember(membershipId: string): Promise<void> {
  return http.delete(`/v1/team/members/${membershipId}`)
}

export function listRoles(): Promise<Role[]> {
  return http.get<Role[]>("/v1/roles")
}

export function listPermissions(): Promise<Permission[]> {
  return http.get<Permission[]>("/v1/permissions")
}

export function createRole(input: {
  name: string
  description?: string
  permissions: string[]
  rank?: number
}): Promise<Role> {
  return http.post<Role>("/v1/roles", input)
}

export function deleteRole(roleId: string): Promise<void> {
  return http.delete(`/v1/roles/${roleId}`)
}

export function listInvitations(): Promise<InvitationList> {
  return http.get<InvitationList>("/v1/invitations")
}

export function createInvitation(input: {
  email: string
  role_id: string
  department_id?: string | null
}): Promise<Invitation> {
  return http.post<Invitation>("/v1/invitations", input)
}

export function approveInvitation(invitationId: string): Promise<Invitation> {
  return http.post<Invitation>(`/v1/invitations/${invitationId}/approve`)
}

export function revokeInvitation(invitationId: string): Promise<void> {
  return http.delete(`/v1/invitations/${invitationId}`)
}

export function acceptInvitation(token: string): Promise<AcceptInvitationResult> {
  return http.post<AcceptInvitationResult>("/v1/invitations/accept", { token })
}

export function listDepartments(): Promise<Department[]> {
  return http.get<Department[]>("/v1/departments")
}

export function createDepartment(input: { name: string; description?: string }): Promise<Department> {
  return http.post<Department>("/v1/departments", input)
}

export function deleteDepartment(departmentId: string): Promise<void> {
  return http.delete(`/v1/departments/${departmentId}`)
}

export function listAuditLogs(params: { page?: number; per_page?: number } = {}): Promise<AuditLogList> {
  return http.get<AuditLogList>("/v1/audit-logs", { query: params })
}

export async function listAllAuditLogs(): Promise<AuditLog[]> {
  return (await listAuditLogs({ per_page: 200 })).items
}

/* ---------------------------------------------------------------- API keys */

export function listApiKeys(): Promise<ApiKey[]> {
  return http.get<ApiKey[]>("/v1/api-keys")
}

export function createApiKey(name: string): Promise<ApiKeyWithSecret> {
  return http.post<ApiKeyWithSecret>("/v1/api-keys", { name })
}

export function rotateApiKey(keyId: string): Promise<ApiKeyWithSecret> {
  return http.post<ApiKeyWithSecret>(`/v1/api-keys/${keyId}/rotate`)
}

export function revokeApiKey(keyId: string): Promise<ApiKey> {
  return http.delete<ApiKey>(`/v1/api-keys/${keyId}`)
}

/* ---------------------------------------------------------------- webhooks */

export function listWebhooks(): Promise<Webhook[]> {
  return http.get<Webhook[]>("/v1/webhooks")
}

export function listWebhookEventTypes(): Promise<WebhookEventType[]> {
  return http.get<WebhookEventType[]>("/v1/webhooks/event-types")
}

export function createWebhook(input: {
  url: string
  description?: string
  events: string[]
}): Promise<WebhookWithSecret> {
  return http.post<WebhookWithSecret>("/v1/webhooks", input)
}

export function updateWebhook(
  webhookId: string,
  input: { url?: string; description?: string; events?: string[]; status?: "active" | "disabled" },
): Promise<Webhook> {
  return http.patch<Webhook>(`/v1/webhooks/${webhookId}`, input)
}

export function rollWebhookSecret(webhookId: string): Promise<WebhookWithSecret> {
  return http.post<WebhookWithSecret>(`/v1/webhooks/${webhookId}/roll-secret`)
}

export function testWebhook(webhookId: string): Promise<WebhookTestResult> {
  return http.post<WebhookTestResult>(`/v1/webhooks/${webhookId}/test`)
}

export function deleteWebhook(webhookId: string): Promise<void> {
  return http.delete(`/v1/webhooks/${webhookId}`)
}

/* ---------------------------------------------------------------- notifications & sessions */

export function listNotifications(limit = 20, signal?: AbortSignal): Promise<NotificationList> {
  return http.get<NotificationList>("/v1/notifications", { query: { limit }, signal })
}

export function markNotificationsRead(): Promise<void> {
  return http.post<void>("/v1/notifications/read")
}

export function getSessions(): Promise<SessionsInfo> {
  return http.get<SessionsInfo>("/v1/sessions")
}

/** Signs out every device, including this one. */
export async function signOutEverywhere(): Promise<void> {
  try {
    await http.delete("/v1/sessions")
  } finally {
    clearAccessToken()
  }
}

/* ---------------------------------------------------------------- helpers */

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

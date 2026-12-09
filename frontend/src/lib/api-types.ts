export interface ApiUser {
  id: string
  full_name: string
  email: string
  avatar_url: string | null
  email_verified: boolean
  status: string
}

export interface ApiOrganization {
  id: string
  name: string
  slug: string
  industry: string | null
  plan: string
  plan_status: string
  trial_ends_at: string | null
}

export interface ApiRoleSummary {
  id: string
  key: string
  name: string
  rank: number
}

export interface ApiWorkspace {
  organization: ApiOrganization
  membership_id: string
  role: string
  role_id: string
}

export interface TokenResponse {
  access_token: string
  token_type: "bearer"
  expires_in: number
  user: ApiUser
  organization: ApiOrganization
  role: ApiRoleSummary
  permissions: string[]
  email_verified: boolean
  csrf_token: string | null
}

export interface MeResponse {
  user: ApiUser
  active_organization: ApiOrganization
  role: ApiRoleSummary
  permissions: string[]
  workspaces: ApiWorkspace[]
}

export interface Member {
  id: string
  user_id: string
  name: string
  email: string
  avatar_url: string | null
  role_id: string
  role: string
  role_rank: number
  department_id: string | null
  department: string | null
  status: string
  presence: "online" | "away" | "offline"
  last_active_at: string | null
  joined_at: string
}

export interface PageMeta {
  page: number
  per_page: number
  total: number
  pages: number
}

export interface MemberList {
  items: Member[]
  meta: PageMeta
}

export interface Role {
  id: string
  key: string
  name: string
  description: string
  rank: number
  is_system: boolean
  is_owner: boolean
  permissions: string[]
  member_count: number
}

export interface Permission {
  key: string
  category: string
  description: string
}

export interface Invitation {
  id: string
  email: string
  role_id: string
  role: string
  department_id: string | null
  department: string | null
  status: string
  expires_at: string
  created_at: string
  invited_by_name: string | null
  invite_url?: string | null
}

export interface InvitationList {
  items: Invitation[]
}

export interface AcceptInvitationResult {
  message: string
  organization: ApiOrganization
  role: ApiRoleSummary
}

export interface Department {
  id: string
  name: string
  description: string
  member_count: number
}

export interface DistributionItem {
  key?: string
  label: string
  value: number
  color?: string
}

export interface TeamOverview {
  kpis: Record<string, number>
  role_distribution: DistributionItem[]
  department_distribution: DistributionItem[]
  presence_distribution: DistributionItem[]
}

export interface AuditLog {
  id: string
  action: string
  actor_name: string | null
  actor_email: string | null
  target_type: string | null
  target_id: string | null
  details: Record<string, unknown> | null
  created_at: string
}

export interface AuditLogList {
  items: AuditLog[]
  meta: PageMeta
}

export interface TeamSettings {
  require_admin_approval?: boolean
  auto_assign?: boolean
  weekly_digest?: boolean
  show_online_status?: boolean
  default_role?: string
}

export interface SettingsEnvelope {
  settings: Record<string, unknown>
}

export interface SettingsSection {
  section: string
  values: Record<string, unknown>
}

export interface PlanInfo {
  plan: string
  plan_status: string
  trial_ends_at: string | null
  seats_used: number
  seats_limit: number | null
  features: string[]
}

/* ---------------------------------------------------------------- API keys & webhooks */

export interface ApiKey {
  id: string
  name: string
  masked_key: string
  status: "active" | "revoked"
  created_by_name: string | null
  created_at: string
  rotated_at: string | null
  last_used_at: string | null
  revoked_at: string | null
}

/** Only create and rotate return the full key; it is never shown again. */
export interface ApiKeyWithSecret {
  api_key: ApiKey
  key: string
}

export interface Webhook {
  id: string
  url: string
  description: string
  events: string[]
  status: "active" | "disabled"
  created_at: string
  last_delivery_at: string | null
  last_status_code: number | null
  last_error: string | null
  failure_streak: number
}

/** Only create and roll-secret return the signing secret. */
export interface WebhookWithSecret {
  webhook: Webhook
  secret: string
}

export interface WebhookEventType {
  type: string
  category: string
  description: string
}

export interface WebhookTestResult {
  ok: boolean
  status_code: number | null
  error: string | null
  duration_ms: number
}

/* ---------------------------------------------------------------- notifications & sessions */

export interface AppNotification {
  id: string
  type: string
  category: "conversation" | "ticket" | "call" | "document" | "team"
  title: string
  detail: string
  link: string | null
  created_at: string
  read: boolean
}

export interface NotificationList {
  items: AppNotification[]
  unread_count: number
}

export interface SessionsInfo {
  active_sessions: number
}

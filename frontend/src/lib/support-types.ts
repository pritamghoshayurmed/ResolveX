export interface IdentityConfig {
  name?: string
}

export interface InstructionsConfig {
  system_prompt?: string
  first_message?: string
}

export interface ModelConfig {
  provider?: string
  model_id?: string
  temperature?: number
  max_tokens?: number
}

export interface AgentConfig {
  identity: IdentityConfig
  instructions: InstructionsConfig
  model: ModelConfig
  knowledge: { kb_ids?: string[]; top_k?: number; min_score?: number }
  tools: { tool_ids?: string[] }
  guardrails: {
    blocked_topics?: string[]
    pii_redaction?: boolean
    max_handoffs?: number
  }
  chat: { welcome_message?: string; suggested_messages?: string[] }
  voice: {
    stt?: { provider?: string; model?: string; language?: string }
    tts?: { provider?: string; voice_id?: string; speed?: number }
    recording?: { enabled?: boolean }
    transfer?: { enabled?: boolean; phone_number?: string }
  }
  escalation: {
    enabled?: boolean
    confidence_threshold?: number
    keywords?: string[]
  }
}

export interface Agent {
  id: string
  org_id: string
  name: string
  type: "chat" | "voice"
  status: string
  draft_config: AgentConfig
  published_version_id: string | null
  published_version: number | null
  created_at: string
  updated_at: string
}

export interface AgentVersion {
  id: string
  agent_id: string
  version: number
  config: AgentConfig
  changelog: string | null
  created_at: string
  published_at: string | null
}

export interface Widget {
  id: string
  org_id: string
  agent_id: string
  name: string
  public_key: string
  status: string
  allowed_origins: string[]
  appearance: Record<string, unknown>
  greeting: string | null
  created_at: string
  updated_at: string
}

export interface WidgetConfig {
  widget_id: string
  agent_name: string
  greeting: string
  suggested_messages: string[]
  appearance: Record<string, unknown>
  embed_snippet: string
}

export interface WidgetSession {
  session_token: string
  expires_at: string
  conversation_id: string
  widget_id: string
  config: WidgetConfig
}

export interface Message {
  id: string
  role: string
  content: string
  citations: Record<string, unknown>[]
  created_at: string
}

export interface PublicChatResponse {
  conversation_id: string
  user_message: Message
  assistant_message: Message | null
  handoff: boolean
}

export interface KnowledgeBase {
  id: string
  org_id: string
  name: string
  description: string
  status: string
  embedding_model: string
  embedding_dimensions: number
  created_at: string
  updated_at: string
}

export interface KnowledgeDocument {
  id: string
  kb_id: string
  title: string
  source_type: string
  source_uri: string | null
  mime_type: string | null
  size_bytes: number
  status: string
  error: string | null
  chunk_count: number
  indexed_at: string | null
  created_at: string
}

export interface KnowledgeSearchHit {
  text: string
  score: number | null
  document_id: string | null
  kb_id: string | null
  title: string | null
  source_uri: string | null
}

export interface Conversation {
  id: string
  org_id: string
  agent_id: string
  widget_id: string | null
  contact_id: string | null
  channel: string
  status: string
  resolution: string | null
  assigned_user_id: string | null
  subject: string | null
  sentiment: string | null
  intent: string | null
  started_at: string
  last_message_at: string
  ended_at: string | null
  /** Present on list rows; null when the visitor never shared a name. */
  contact_name?: string | null
}

export interface Contact {
  id: string
  visitor_id: string
  name: string | null
  email: string | null
  phone: string | null
  attributes: Record<string, unknown>
  last_seen_at: string
}

export interface ConversationDetail extends Conversation {
  contact: Contact | null
  messages: Message[]
}

export interface NamedCount {
  name: string
  count: number
}

export interface ConversationStats {
  days: number
  total: number
  open: number
  handed_off: number
  resolved: number
  resolved_by_ai: number
  resolved_by_human: number
  avg_response_ms: number | null
  daily: { date: string; conversations: number; handoffs: number; resolved_by_ai: number }[]
  top_intents: NamedCount[]
  channels: NamedCount[]
}

export type TicketStatus = "open" | "pending" | "resolved" | "closed"
export type TicketPriority = "low" | "medium" | "high" | "urgent"

export interface Ticket {
  id: string
  number: number
  conversation_id: string | null
  contact_id: string | null
  subject: string
  description: string
  priority: TicketPriority
  status: TicketStatus
  assignee_user_id: string | null
  /** A user id, or "ai" when the chat runtime created it. */
  created_by: string
  tags: string[]
  created_at: string
  updated_at: string
  channel: string | null
  contact_name: string | null
  contact_email: string | null
  contact_phone: string | null
}

export interface TicketList {
  items: Ticket[]
  total: number
  page: number
  per_page: number
}

export interface TicketStats {
  total: number
  by_status: Record<TicketStatus, number>
  by_priority: Record<TicketPriority, number>
  daily: { date: string; created: number; resolved: number }[]
}

export interface PhoneNumber {
  id: string
  e164: string
  agent_id: string | null
  label: string | null
  created_at: string
}

export interface ConversationList {
  items: Conversation[]
  total: number
  page: number
  per_page: number
}

export interface Handoff {
  id: string
  conversation_id: string
  reason: string
  status: string
  assigned_user_id: string | null
  summary: string | null
  created_at: string
}

export interface Call {
  id: string
  org_id: string
  conversation_id: string | null
  agent_id: string | null
  direction: string
  status: string
  from_number: string | null
  to_number: string | null
  livekit_room: string | null
  started_at: string
  ended_at: string | null
  duration_sec: number
  disposition: string | null
  summary: string | null
}

export interface CallTranscriptEntry {
  role: string
  text: string
  at?: string
}

export interface CallDetailResponse {
  call: Call
  transcript: CallTranscriptEntry[]
  recording_url: string | null
}

export interface VoiceSession {
  room_name: string
  url: string
  token: string
  call_id: string | null
}

export interface UsageMetric {
  metric: string
  total: number
  events: number
}

export interface UsageSummary {
  from_date: string
  to_date: string
  metrics: UsageMetric[]
}

import { ApiError, http } from "@/lib/http"
import type {
  Agent,
  AgentConfig,
  AgentVersion,
  Call,
  CallDetailResponse,
  Conversation,
  ConversationDetail,
  ConversationList,
  Handoff,
  KnowledgeBase,
  KnowledgeDocument,
  KnowledgeSearchHit,
  Message,
  PhoneNumber,
  PublicChatResponse,
  ConversationStats,
  Ticket,
  TicketList,
  TicketPriority,
  TicketStats,
  TicketStatus,
  UsageSummary,
  VoiceSession,
  Widget,
  WidgetConfig,
  WidgetSession,
} from "@/lib/support-types"

/* ---------------------------------------------------------------- agents */

export function listAgents(signal?: AbortSignal): Promise<Agent[]> {
  return http.get<Agent[]>("/v1/agents", { signal })
}

export function createAgent(input: { type: "chat" | "voice"; name: string }): Promise<Agent> {
  return http.post<Agent>("/v1/agents", input)
}

export function updateAgentConfig(agentId: string, config: AgentConfig): Promise<Agent> {
  return http.patch<Agent>(`/v1/agents/${agentId}/config`, config)
}

export function publishAgent(agentId: string, changelog?: string): Promise<AgentVersion> {
  return http.post<AgentVersion>(`/v1/agents/${agentId}/publish`, { changelog: changelog ?? null })
}

export function rollbackAgent(agentId: string, version: number): Promise<Agent> {
  return http.post<Agent>(`/v1/agents/${agentId}/rollback/${version}`)
}

export function listAgentVersions(agentId: string, signal?: AbortSignal): Promise<AgentVersion[]> {
  return http.get<AgentVersion[]>(`/v1/agents/${agentId}/versions`, { signal })
}

export function toggleAgent(agentId: string, online: boolean): Promise<Agent> {
  return http.post<Agent>(`/v1/agents/${agentId}/toggle`, { online })
}

/* ---------------------------------------------------------------- widgets */

export function listWidgets(signal?: AbortSignal): Promise<Widget[]> {
  return http.get<Widget[]>("/v1/widgets", { signal })
}

export function createWidget(input: {
  agent_id: string
  name?: string
  allowed_origins?: string[]
  greeting?: string
}): Promise<Widget> {
  return http.post<Widget>("/v1/widgets", input)
}

export function updateWidget(
  widgetId: string,
  input: {
    name?: string
    status?: "active" | "disabled"
    allowed_origins?: string[]
    greeting?: string
  },
): Promise<Widget> {
  return http.patch<Widget>(`/v1/widgets/${widgetId}`, input)
}

export function rotateWidgetKey(widgetId: string): Promise<Widget> {
  return http.post<Widget>(`/v1/widgets/${widgetId}/rotate-key`)
}

/* ---------------------------------------------------------------- public widget API (anonymous visitor) */

export function getPublicWidgetConfig(publicKey: string): Promise<WidgetConfig> {
  return http.get<WidgetConfig>("/v1/public/widget/config", { query: { key: publicKey }, auth: false })
}

export function createWidgetSession(input: {
  public_key: string
  visitor_id?: string
  page_url?: string
  visitor?: Record<string, unknown>
}): Promise<WidgetSession> {
  return http.post<WidgetSession>("/v1/public/widget/session", input, { auth: false })
}

export function listPublicMessages(sessionToken: string): Promise<Message[]> {
  return http.get<Message[]>("/v1/public/chat/messages", { bearer: sessionToken })
}

export function sendPublicMessage(
  sessionToken: string,
  input: { content: string; client_message_id?: string },
): Promise<PublicChatResponse> {
  return http.post<PublicChatResponse>("/v1/public/chat/messages", input, { bearer: sessionToken })
}

/* ---------------------------------------------------------------- knowledge */

export function listKnowledgeBases(signal?: AbortSignal): Promise<KnowledgeBase[]> {
  return http.get<KnowledgeBase[]>("/v1/knowledge-bases", { signal })
}

export function createKnowledgeBase(input: { name: string; description?: string }): Promise<KnowledgeBase> {
  return http.post<KnowledgeBase>("/v1/knowledge-bases", input)
}

export function listDocuments(kbId: string, signal?: AbortSignal): Promise<KnowledgeDocument[]> {
  return http.get<KnowledgeDocument[]>(`/v1/knowledge-bases/${kbId}/documents`, { signal })
}

export function getDocument(documentId: string, signal?: AbortSignal): Promise<KnowledgeDocument> {
  return http.get<KnowledgeDocument>(`/v1/documents/${documentId}`, { signal })
}

/** Documents are indexed asynchronously: the returned status is "pending" until ingestion finishes. */
export function createDocument(
  kbId: string,
  input: {
    title: string
    content: string
    source_type?: "text" | "faq" | "url" | "file"
    source_uri?: string
    metadata?: Record<string, unknown>
  },
): Promise<KnowledgeDocument> {
  return http.post<KnowledgeDocument>(`/v1/knowledge-bases/${kbId}/documents`, input)
}

/** Uploads a PDF, HTML, Markdown, CSV, JSON or text file (max 20 MB). */
export function uploadDocument(kbId: string, file: File, title?: string): Promise<KnowledgeDocument> {
  const form = new FormData()
  form.append("file", file)
  return http.post<KnowledgeDocument>(`/v1/knowledge-bases/${kbId}/documents/upload`, form, {
    query: { title },
  })
}

export function deleteDocument(documentId: string): Promise<void> {
  return http.delete(`/v1/documents/${documentId}`)
}

export function indexDocument(
  documentId: string,
): Promise<{ document_id: string; status: string; chunk_count: number }> {
  return http.post(`/v1/documents/${documentId}/index`)
}

export function searchKnowledge(
  kbId: string,
  input: { query: string; kb_ids?: string[]; top_k?: number },
): Promise<KnowledgeSearchHit[]> {
  return http.post<KnowledgeSearchHit[]>(`/v1/knowledge-bases/${kbId}/search`, input)
}

/* ---------------------------------------------------------------- conversations (human inbox) */

export function listConversations(
  params: { status?: string; q?: string; days?: number; page?: number; per_page?: number } = {},
  signal?: AbortSignal,
): Promise<ConversationList> {
  return http.get<ConversationList>("/v1/conversations", { query: params, signal })
}

export function getConversation(conversationId: string, signal?: AbortSignal): Promise<ConversationDetail> {
  return http.get<ConversationDetail>(`/v1/conversations/${conversationId}`, { signal })
}

export function takeoverConversation(conversationId: string): Promise<Conversation> {
  return http.post<Conversation>(`/v1/conversations/${conversationId}/takeover`)
}

export function replyToConversation(conversationId: string, content: string): Promise<Message> {
  return http.post<Message>(`/v1/conversations/${conversationId}/reply`, { content })
}

export function resolveConversation(
  conversationId: string,
  resolution: "ai" | "human" | "unresolved" = "human",
): Promise<Conversation> {
  return http.post<Conversation>(`/v1/conversations/${conversationId}/resolve`, { resolution })
}

export function listHandoffs(status?: string, signal?: AbortSignal): Promise<Handoff[]> {
  return http.get<Handoff[]>("/v1/handoffs", { query: { status }, signal })
}

export function getConversationStats(days = 30, signal?: AbortSignal): Promise<ConversationStats> {
  return http.get<ConversationStats>("/v1/conversations/stats", { query: { days }, signal })
}

/* ---------------------------------------------------------------- tickets */

export function listTickets(
  params: { status?: string; priority?: string; q?: string; page?: number; per_page?: number } = {},
  signal?: AbortSignal,
): Promise<TicketList> {
  return http.get<TicketList>("/v1/tickets", { query: params, signal })
}

export function getTicket(ticketId: string, signal?: AbortSignal): Promise<Ticket> {
  return http.get<Ticket>(`/v1/tickets/${ticketId}`, { signal })
}

export function getTicketStats(days = 30, signal?: AbortSignal): Promise<TicketStats> {
  return http.get<TicketStats>("/v1/tickets/stats", { query: { days }, signal })
}

export function createTicket(input: {
  subject: string
  description?: string
  priority?: TicketPriority
  conversation_id?: string
  assignee_user_id?: string
  tags?: string[]
}): Promise<Ticket> {
  return http.post<Ticket>("/v1/tickets", input)
}

export function updateTicket(
  ticketId: string,
  input: {
    subject?: string
    description?: string
    priority?: TicketPriority
    status?: TicketStatus
    assignee_user_id?: string
    tags?: string[]
  },
): Promise<Ticket> {
  return http.patch<Ticket>(`/v1/tickets/${ticketId}`, input)
}

/* ---------------------------------------------------------------- voice */

export function listCalls(limit = 100, signal?: AbortSignal): Promise<Call[]> {
  return http.get<Call[]>("/v1/calls", { query: { limit }, signal })
}

export function getCall(id: string, signal?: AbortSignal) {
  return http.get<CallDetailResponse>(`/v1/calls/${id}`, { signal })
}

export function listPhoneNumbers(signal?: AbortSignal): Promise<PhoneNumber[]> {
  return http.get<PhoneNumber[]>("/v1/voice/numbers", { signal })
}

export function createTestVoiceSession(agentId: string): Promise<VoiceSession> {
  return http.post<VoiceSession>("/v1/voice/sessions", { agent_id: agentId })
}

/* ---------------------------------------------------------------- analytics */

export function getUsage(days = 30, signal?: AbortSignal): Promise<UsageSummary> {
  return http.get<UsageSummary>("/v1/usage", { query: { days }, signal })
}

export { ApiError }

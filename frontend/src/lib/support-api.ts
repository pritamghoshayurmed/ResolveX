import { ApiError } from "@/lib/api"
import type {
  Agent,
  AgentConfig,
  AgentVersion,
  Call,
  Conversation,
  ConversationDetail,
  ConversationList,
  Handoff,
  KnowledgeBase,
  KnowledgeChatResponse,
  KnowledgeChatTurn,
  KnowledgeDocument,
  KnowledgeSearchHit,
  Message,
  PublicChatResponse,
  UsageSummary,
  VoiceSession,
  Widget,
  WidgetConfig,
  WidgetSession,
} from "@/lib/support-types"

const ORG_ID = "woodmaster-cnc"

function isoAgo(days: number, minutes = 0): string {
  const date = new Date()
  date.setDate(date.getDate() - days)
  date.setMinutes(date.getMinutes() - minutes)
  return date.toISOString()
}

function defaultConfig(name: string, type: "chat" | "voice"): AgentConfig {
  return {
    identity: { name },
    instructions: {
      system_prompt: `You are ${name}, an AI customer support specialist for Woodmaster CNC. Be concise, accurate, and helpful.`,
      first_message:
        type === "voice"
          ? "Hello! Thanks for calling Woodmaster CNC support. How can I help you today?"
          : "Hi there! Welcome to Woodmaster CNC support. How can I help you today?",
    },
    model: {
      provider: "bedrock",
      model_id: type === "voice" ? "anthropic.claude-3-5-haiku" : "anthropic.claude-3-5-sonnet",
      temperature: 0.3,
      max_tokens: 1024,
    },
    knowledge: { kb_ids: ["kb-1", "kb-2"], top_k: 4, min_score: 0.65 },
    tools: { tool_ids: ["order_lookup", "warranty_check"] },
    guardrails: {
      blocked_topics: ["competitor_pricing", "internal_salaries"],
      pii_redaction: true,
      max_handoffs: 2,
    },
    chat: {
      welcome_message: "Hi! Ask me about CNC machine specs, warranty, or order status.",
      suggested_messages: [
        "What is the warranty period?",
        "Track my machine delivery",
        "Spindle calibration guide",
      ],
    },
    voice: {
      stt: { provider: "deepgram", model: "nova-2", language: "en-US" },
      tts: { provider: "elevenlabs", voice_id: "rachel", speed: 1.0 },
      recording: { enabled: true },
      transfer: { enabled: true, phone_number: "+1-800-555-0199" },
    },
    escalation: {
      enabled: true,
      confidence_threshold: 0.7,
      keywords: ["refund", "manager", "broken", "urgent"],
    },
  }
}

let mockAgents: Agent[] = [
  {
    id: "agent-chat-1",
    org_id: ORG_ID,
    name: "Aria Support",
    type: "chat",
    status: "active",
    draft_config: defaultConfig("Aria Support", "chat"),
    published_version_id: "ver-chat-4",
    published_version: 4,
    created_at: isoAgo(45),
    updated_at: isoAgo(1),
  },
  {
    id: "agent-voice-1",
    org_id: ORG_ID,
    name: "Nova Voice AI",
    type: "voice",
    status: "active",
    draft_config: defaultConfig("Nova Voice AI", "voice"),
    published_version_id: "ver-voice-2",
    published_version: 2,
    created_at: isoAgo(30),
    updated_at: isoAgo(2),
  },
  {
    id: "agent-chat-2",
    org_id: ORG_ID,
    name: "Sales Concierge",
    type: "chat",
    status: "paused",
    draft_config: defaultConfig("Sales Concierge", "chat"),
    published_version_id: "ver-chat-1",
    published_version: 1,
    created_at: isoAgo(20),
    updated_at: isoAgo(5),
  },
]

let mockWidgets: Widget[] = [
  {
    id: "widget-1",
    org_id: ORG_ID,
    agent_id: "agent-chat-1",
    name: "Main Website Widget",
    public_key: "rx_pk_woodmaster_live_01",
    status: "active",
    allowed_origins: ["https://woodmastercnc.com", "http://localhost:5173"],
    appearance: { primaryColor: "#2563eb", position: "bottom-right" },
    greeting: "Hi! How can we help with your Woodmaster CNC machine today?",
    created_at: isoAgo(40),
    updated_at: isoAgo(3),
  },
]

const conversationTemplates: Array<{
  id: string
  agent_id: string
  channel: string
  status: string
  resolution: string | null
  subject: string
  intent: string
  sentiment: string
  daysAgo: number
  minutesAgo: number
  messages: Array<{ role: string; content: string }>
}> = [
  {
    id: "conv-1",
    agent_id: "agent-chat-1",
    channel: "chat",
    status: "resolved",
    resolution: "ai",
    subject: "Warranty period for Pro-X500",
    intent: "Warranty & Coverage",
    sentiment: "positive",
    daysAgo: 0,
    minutesAgo: 4,
    messages: [
      { role: "user", content: "What is the warranty period for the CNC Pro-X500?" },
      {
        role: "assistant",
        content:
          "The CNC Pro-X500 includes a 2-year comprehensive hardware warranty covering the spindle, stepper motors, and controller board.",
      },
    ],
  },
  {
    id: "conv-2",
    agent_id: "agent-chat-1",
    channel: "chat",
    status: "open",
    resolution: null,
    subject: "Spindle overheating alert E-14",
    intent: "Hardware Troubleshooting",
    sentiment: "negative",
    daysAgo: 0,
    minutesAgo: 12,
    messages: [
      { role: "user", content: "Our router stopped mid-job with error E-14 spindle overheating." },
      {
        role: "assistant",
        content:
          "Error E-14 indicates the coolant flow sensor detected low circulation. Please check the chiller reservoir level and pump intake filter.",
      },
      { role: "user", content: "Coolant is full, pump is running. Can a technician check this?" },
    ],
  },
  {
    id: "conv-3",
    agent_id: "agent-voice-1",
    channel: "voice",
    status: "in_progress",
    resolution: null,
    subject: "Invoice copy for order #WM-8842",
    intent: "Billing & Invoices",
    sentiment: "neutral",
    daysAgo: 0,
    minutesAgo: 35,
    messages: [
      { role: "user", content: "Could you resend the GST invoice for order #WM-8842?" },
      { role: "assistant", content: "I've located order #WM-8842 and queued the PDF invoice to your billing email." },
    ],
  },
  {
    id: "conv-4",
    agent_id: "agent-voice-1",
    channel: "voice",
    status: "resolved",
    resolution: "ai",
    subject: "Shipment tracking for spare collets",
    intent: "Order & Shipping",
    sentiment: "positive",
    daysAgo: 1,
    minutesAgo: 0,
    messages: [
      { role: "user", content: "Where is my ER-32 collet set order?" },
      { role: "assistant", content: "Your shipment departed our Bengaluru hub and is scheduled for delivery tomorrow by 5 PM." },
    ],
  },
  {
    id: "conv-5",
    agent_id: "agent-chat-1",
    channel: "chat",
    status: "resolved",
    resolution: "human",
    subject: "Custom G-code post-processor setup",
    intent: "Software & Calibration",
    sentiment: "neutral",
    daysAgo: 2,
    minutesAgo: 0,
    messages: [
      { role: "user", content: "Need the Fusion 360 post-processor file for Mach4." },
      { role: "assistant", content: "Here is the verified Woodmaster Mach4 CPS post-processor link and setup steps." },
    ],
  },
  {
    id: "conv-6",
    agent_id: "agent-chat-1",
    channel: "chat",
    status: "on_hold",
    resolution: null,
    subject: "Bulk quote for 4 industrial routers",
    intent: "Sales & Quotes",
    sentiment: "positive",
    daysAgo: 3,
    minutesAgo: 0,
    messages: [
      { role: "user", content: "Looking for enterprise pricing on 4 Pro-X500 units." },
    ],
  },
  {
    id: "conv-7",
    agent_id: "agent-chat-1",
    channel: "chat",
    status: "resolved",
    resolution: "ai",
    subject: "Z-axis homing sensor replacement",
    intent: "Hardware Troubleshooting",
    sentiment: "neutral",
    daysAgo: 5,
    minutesAgo: 0,
    messages: [
      { role: "user", content: "Which inductive proximity sensor part number fits the Z-axis?" },
      { role: "assistant", content: "Use part #WM-PROX-12N (NPN normally open, 12-24V DC)." },
    ],
  },
  {
    id: "conv-8",
    agent_id: "agent-voice-1",
    channel: "voice",
    status: "resolved",
    resolution: "ai",
    subject: "Annual maintenance contract renewal",
    intent: "Warranty & Coverage",
    sentiment: "positive",
    daysAgo: 7,
    minutesAgo: 0,
    messages: [{ role: "user", content: "How do we renew our AMC for 2027?" }],
  },
  {
    id: "conv-9",
    agent_id: "agent-chat-1",
    channel: "chat",
    status: "resolved",
    resolution: "ai",
    subject: "Vacuum table gasket replacement",
    intent: "Order & Shipping",
    sentiment: "neutral",
    daysAgo: 10,
    minutesAgo: 0,
    messages: [{ role: "user", content: "Do you stock 8mm EPDM vacuum cord?" }],
  },
  {
    id: "conv-10",
    agent_id: "agent-voice-1",
    channel: "voice",
    status: "resolved",
    resolution: "ai",
    subject: "Controller firmware v4.2 update",
    intent: "Software & Calibration",
    sentiment: "positive",
    daysAgo: 14,
    minutesAgo: 0,
    messages: [{ role: "user", content: "Is firmware v4.2 safe for 2024 controllers?" }],
  },
  {
    id: "conv-11",
    agent_id: "agent-chat-1",
    channel: "chat",
    status: "resolved",
    resolution: "ai",
    subject: "Dust collector CFM recommendation",
    intent: "Hardware Troubleshooting",
    sentiment: "neutral",
    daysAgo: 19,
    minutesAgo: 0,
    messages: [{ role: "user", content: "What CFM rating is recommended for the 4x8 table?" }],
  },
  {
    id: "conv-12",
    agent_id: "agent-chat-1",
    channel: "chat",
    status: "resolved",
    resolution: "human",
    subject: "VAT exemption certificate upload",
    intent: "Billing & Invoices",
    sentiment: "neutral",
    daysAgo: 24,
    minutesAgo: 0,
    messages: [{ role: "user", content: "Where do I upload our tax exemption certificate?" }],
  },
]

let mockConversations: ConversationDetail[] = conversationTemplates.map((tpl) => {
  const startedAt = isoAgo(tpl.daysAgo, tpl.minutesAgo)
  return {
    id: tpl.id,
    org_id: ORG_ID,
    agent_id: tpl.agent_id,
    widget_id: tpl.channel === "chat" ? "widget-1" : null,
    contact_id: `contact-${tpl.id}`,
    channel: tpl.channel,
    status: tpl.status,
    resolution: tpl.resolution,
    assigned_user_id: tpl.resolution === "human" ? "mem-2" : null,
    subject: tpl.subject,
    sentiment: tpl.sentiment,
    intent: tpl.intent,
    started_at: startedAt,
    last_message_at: startedAt,
    ended_at: tpl.status === "resolved" ? startedAt : null,
    messages: tpl.messages.map((msg, idx) => ({
      id: `${tpl.id}-msg-${idx + 1}`,
      role: msg.role,
      content: msg.content,
      citations: [],
      created_at: startedAt,
    })),
  }
})

let mockHandoffs: Handoff[] = [
  {
    id: "handoff-1",
    conversation_id: "conv-2",
    reason: "Customer requested a technician for persistent spindle error E-14",
    status: "pending",
    assigned_user_id: null,
    summary: "Chiller reservoir is full and pump is running, but E-14 persists.",
    created_at: isoAgo(0, 11),
  },
  {
    id: "handoff-2",
    conversation_id: "conv-6",
    reason: "Enterprise multi-unit quote requires sales approval",
    status: "assigned",
    assigned_user_id: "mem-4",
    summary: "4x CNC Pro-X500 enterprise quote request.",
    created_at: isoAgo(3, 15),
  },
]

let mockCalls: Call[] = [
  {
    id: "call-1",
    org_id: ORG_ID,
    conversation_id: "conv-4",
    agent_id: "agent-voice-1",
    direction: "inbound",
    status: "completed",
    from_number: "+91 98765 43210",
    to_number: "+1 800 555 0199",
    livekit_room: "room-wm-1041",
    started_at: isoAgo(0, 18),
    ended_at: isoAgo(0, 15),
    duration_sec: 184,
    disposition: "resolved_by_ai",
    summary: "Provided shipment tracking update for ER-32 collet set.",
  },
  {
    id: "call-2",
    org_id: ORG_ID,
    conversation_id: null,
    agent_id: "agent-voice-1",
    direction: "inbound",
    status: "completed",
    from_number: "+91 99812 11044",
    to_number: "+1 800 555 0199",
    livekit_room: "room-wm-1039",
    started_at: isoAgo(1, 40),
    ended_at: isoAgo(1, 36),
    duration_sec: 242,
    disposition: "resolved_by_ai",
    summary: "Walked caller through emergency stop reset and homing sequence.",
  },
  {
    id: "call-3",
    org_id: ORG_ID,
    conversation_id: "conv-10",
    agent_id: "agent-voice-1",
    direction: "inbound",
    status: "completed",
    from_number: "+1 415 555 0148",
    to_number: "+1 800 555 0199",
    livekit_room: "room-wm-1022",
    started_at: isoAgo(4, 20),
    ended_at: isoAgo(4, 17),
    duration_sec: 156,
    disposition: "resolved_by_ai",
    summary: "Confirmed firmware v4.2 compatibility with 2024 controller boards.",
  },
  {
    id: "call-4",
    org_id: ORG_ID,
    conversation_id: null,
    agent_id: "agent-voice-1",
    direction: "outbound",
    status: "completed",
    from_number: "+1 800 555 0199",
    to_number: "+44 20 7946 0921",
    livekit_room: "room-wm-1015",
    started_at: isoAgo(9, 10),
    ended_at: isoAgo(9, 5),
    duration_sec: 310,
    disposition: "transferred",
    summary: "Follow-up on scheduled preventative maintenance visit.",
  },
  {
    id: "call-5",
    org_id: ORG_ID,
    conversation_id: null,
    agent_id: "agent-voice-1",
    direction: "inbound",
    status: "completed",
    from_number: "+91 98201 77431",
    to_number: "+1 800 555 0199",
    livekit_room: "room-wm-1008",
    started_at: isoAgo(16, 0),
    ended_at: isoAgo(15, 57),
    duration_sec: 195,
    disposition: "resolved_by_ai",
    summary: "Answered questions about 3-phase power requirements for Pro-X500.",
  },
]

let publicMessages: Message[] = [
  {
    id: "pub-msg-1",
    role: "assistant",
    content: "Hi! Ask me about CNC machine specs, warranty, or order status.",
    citations: [],
    created_at: isoAgo(0, 5),
  },
]

export async function listAgents(_signal?: AbortSignal): Promise<Agent[]> {
  return [...mockAgents]
}

export async function createAgent(input: {
  type: "chat" | "voice"
  name: string
}): Promise<Agent> {
  const now = new Date().toISOString()
  const agent: Agent = {
    id: `agent-${input.type}-${Date.now()}`,
    org_id: ORG_ID,
    name: input.name,
    type: input.type,
    status: "active",
    draft_config: defaultConfig(input.name, input.type),
    published_version_id: null,
    published_version: null,
    created_at: now,
    updated_at: now,
  }
  mockAgents = [agent, ...mockAgents]
  return agent
}

export async function updateAgentConfig(
  agentId: string,
  config: AgentConfig,
): Promise<Agent> {
  const index = mockAgents.findIndex((a) => a.id === agentId)
  if (index === -1) throw new ApiError(404, "not_found", "Agent not found.")
  const updated: Agent = {
    ...mockAgents[index],
    name: config.identity?.name || mockAgents[index].name,
    draft_config: config,
    updated_at: new Date().toISOString(),
  }
  mockAgents[index] = updated
  return updated
}

export async function publishAgent(agentId: string, changelog?: string): Promise<AgentVersion> {
  const index = mockAgents.findIndex((a) => a.id === agentId)
  if (index === -1) throw new ApiError(404, "not_found", "Agent not found.")
  const nextVersion = (mockAgents[index].published_version ?? 0) + 1
  const versionId = `ver-${agentId}-${nextVersion}`
  const now = new Date().toISOString()
  mockAgents[index] = {
    ...mockAgents[index],
    published_version_id: versionId,
    published_version: nextVersion,
    updated_at: now,
  }
  return {
    id: versionId,
    agent_id: agentId,
    version: nextVersion,
    config: mockAgents[index].draft_config,
    changelog: changelog ?? null,
    created_at: now,
    published_at: now,
  }
}

export async function toggleAgent(agentId: string, online: boolean): Promise<Agent> {
  const index = mockAgents.findIndex((a) => a.id === agentId)
  if (index === -1) throw new ApiError(404, "not_found", "Agent not found.")
  const updated: Agent = {
    ...mockAgents[index],
    status: online ? "active" : "paused",
    updated_at: new Date().toISOString(),
  }
  mockAgents[index] = updated
  return updated
}

export async function listWidgets(_signal?: AbortSignal): Promise<Widget[]> {
  return [...mockWidgets]
}

export async function createWidget(input: {
  agent_id: string
  name?: string
  allowed_origins?: string[]
  greeting?: string
}): Promise<Widget> {
  const now = new Date().toISOString()
  const widget: Widget = {
    id: `widget-${Date.now()}`,
    org_id: ORG_ID,
    agent_id: input.agent_id,
    name: input.name ?? "Support Widget",
    public_key: `rx_pk_demo_${Date.now()}`,
    status: "active",
    allowed_origins: input.allowed_origins ?? ["*"],
    appearance: { primaryColor: "#2563eb", position: "bottom-right" },
    greeting: input.greeting ?? "Hi! How can we help you today?",
    created_at: now,
    updated_at: now,
  }
  mockWidgets = [...mockWidgets, widget]
  return widget
}

export async function updateWidget(
  widgetId: string,
  input: {
    name?: string
    status?: "active" | "disabled"
    allowed_origins?: string[]
    greeting?: string
  },
): Promise<Widget> {
  const index = mockWidgets.findIndex((w) => w.id === widgetId)
  if (index === -1) throw new ApiError(404, "not_found", "Widget not found.")
  const updated: Widget = {
    ...mockWidgets[index],
    ...input,
    updated_at: new Date().toISOString(),
  }
  mockWidgets[index] = updated
  return updated
}

export async function getPublicWidgetConfig(publicKey: string): Promise<WidgetConfig> {
  const widget = mockWidgets.find((w) => w.public_key === publicKey) ?? mockWidgets[0]
  return {
    widget_id: widget.id,
    agent_name: "Aria Support",
    greeting: widget.greeting ?? "Hi! How can we help?",
    suggested_messages: ["What is the warranty period?", "Track my order"],
    appearance: widget.appearance,
    embed_snippet: `<script src="https://cdn.resolvex.ai/widget.js" data-key="${widget.public_key}"></script>`,
  }
}

export async function createWidgetSession(input: {
  public_key: string
  visitor_id?: string
  page_url?: string
  visitor?: Record<string, unknown>
}): Promise<WidgetSession> {
  const config = await getPublicWidgetConfig(input.public_key)
  return {
    session_token: `demo-widget-session-${Date.now()}`,
    expires_at: isoAgo(-1),
    conversation_id: "conv-1",
    widget_id: config.widget_id,
    config,
  }
}

export async function listPublicMessages(_sessionToken: string): Promise<Message[]> {
  return [...publicMessages]
}

export async function sendPublicMessage(
  _sessionToken: string,
  input: { content: string; client_message_id?: string },
): Promise<PublicChatResponse> {
  const now = new Date().toISOString()
  const userMessage: Message = {
    id: `pub-u-${Date.now()}`,
    role: "user",
    content: input.content,
    citations: [],
    created_at: now,
  }
  const assistantMessage: Message = {
    id: `pub-a-${Date.now() + 1}`,
    role: "assistant",
    content:
      "Thanks for reaching out! In demo mode, I can confirm your Woodmaster CNC inquiry has been logged and our knowledge base covers Pro-X500 specs, warranty, and calibration.",
    citations: [{ title: "CNC Pro-X500 Operator Manual", score: 0.91 }],
    created_at: now,
  }
  publicMessages = [...publicMessages, userMessage, assistantMessage]
  return {
    conversation_id: "conv-1",
    user_message: userMessage,
    assistant_message: assistantMessage,
    handoff: false,
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? ""
const DEFAULT_ORG_HEADER = (import.meta.env.VITE_ORG_ID as string | undefined)?.trim() ?? ""

async function ragFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (DEFAULT_ORG_HEADER && !headers.has("X-Org-Id")) {
    headers.set("X-Org-Id", DEFAULT_ORG_HEADER)
  }
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  })

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`
    try {
      const payload = (await response.json()) as { detail?: unknown; message?: unknown }
      if (typeof payload.detail === "string" && payload.detail) {
        message = payload.detail
      } else if (typeof payload.message === "string" && payload.message) {
        message = payload.message
      }
    } catch {
      // Keep default status message when response body is not JSON.
    }
    throw new ApiError(response.status, "rag_api_error", message)
  }

  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

export async function listKnowledgeBases(signal?: AbortSignal): Promise<KnowledgeBase[]> {
  return ragFetch<KnowledgeBase[]>("/v1/knowledge-bases", { signal })
}

export async function createKnowledgeBase(input: {
  name: string
  description?: string
}): Promise<KnowledgeBase> {
  return ragFetch<KnowledgeBase>("/v1/knowledge-bases", {
    method: "POST",
    body: JSON.stringify({
      name: input.name,
      description: input.description ?? "",
    }),
  })
}

export async function deleteKnowledgeBase(kbId: string): Promise<void> {
  await ragFetch<void>(`/v1/knowledge-bases/${encodeURIComponent(kbId)}`, {
    method: "DELETE",
  })
}

export async function listDocuments(
  kbId: string,
  signal?: AbortSignal,
): Promise<KnowledgeDocument[]> {
  return ragFetch<KnowledgeDocument[]>(
    `/v1/knowledge-bases/${encodeURIComponent(kbId)}/documents`,
    { signal },
  )
}

export async function uploadDocumentFile(
  kbId: string,
  file: File,
  options: { title?: string; sourceType?: string; sync?: boolean } = {},
): Promise<KnowledgeDocument> {
  const form = new FormData()
  form.append("file", file)
  if (options.title?.trim()) {
    form.append("title", options.title.trim())
  }
  if (options.sourceType?.trim()) {
    form.append("source_type", options.sourceType.trim())
  }
  const query = options.sync ? "?sync=true" : ""
  return ragFetch<KnowledgeDocument>(
    `/v1/knowledge-bases/${encodeURIComponent(kbId)}/documents${query}`,
    {
      method: "POST",
      body: form,
    },
  )
}

export async function createDocument(
  kbId: string,
  input: {
    title: string
    content: string
    source_type?: "text" | "faq" | "url" | "file"
    source_uri?: string
    metadata?: Record<string, unknown>
  },
): Promise<KnowledgeDocument> {
  const safeBase = input.title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "") || "document"
  const filename = safeBase.endsWith(".txt") ? safeBase : `${safeBase}.txt`
  const file = new File([input.content], filename, { type: "text/plain" })
  return uploadDocumentFile(kbId, file, {
    title: input.title.trim(),
    sourceType: input.source_type ?? "text",
  })
}

export async function indexDocument(
  documentId: string,
  options: { sync?: boolean } = {},
): Promise<KnowledgeDocument> {
  const query = options.sync ? "?sync=true" : ""
  return ragFetch<KnowledgeDocument>(
    `/v1/documents/${encodeURIComponent(documentId)}/reindex${query}`,
    { method: "POST" },
  )
}

export async function deleteDocument(documentId: string): Promise<void> {
  await ragFetch<void>(`/v1/documents/${encodeURIComponent(documentId)}`, {
    method: "DELETE",
  })
}

export async function searchKnowledge(
  kbId: string,
  input: { query: string; kb_ids?: string[]; top_k?: number; min_score?: number },
): Promise<KnowledgeSearchHit[]> {
  const response = await ragFetch<{ query: string; hits: KnowledgeSearchHit[] }>(
    `/v1/knowledge-bases/${encodeURIComponent(kbId)}/search`,
    {
      method: "POST",
      body: JSON.stringify({
        query: input.query,
        kb_ids: input.kb_ids,
        top_k: input.top_k ?? 5,
        min_score: input.min_score ?? 0,
      }),
    },
  )
  return response.hits
}

export async function chatWithKnowledge(
  kbId: string,
  input: {
    query: string
    kb_ids?: string[]
    history?: KnowledgeChatTurn[]
    top_k?: number
    min_score?: number
  },
): Promise<KnowledgeChatResponse> {
  return ragFetch<KnowledgeChatResponse>(
    `/v1/knowledge-bases/${encodeURIComponent(kbId)}/chat`,
    {
      method: "POST",
      body: JSON.stringify({
        query: input.query,
        kb_ids: input.kb_ids,
        history: input.history ?? [],
        top_k: input.top_k ?? 5,
        min_score: input.min_score ?? 0.2,
      }),
    },
  )
}

export async function listConversations(
  params: { status?: string; page?: number; per_page?: number } = {},
  _signal?: AbortSignal,
): Promise<ConversationList> {
  let items: Conversation[] = mockConversations.map(({ messages: _messages, ...rest }) => rest)
  if (params.status && params.status !== "all") {
    items = items.filter((c) => c.status === params.status)
  }
  const page = params.page ?? 1
  const perPage = params.per_page ?? 50
  const start = (page - 1) * perPage
  return {
    items: items.slice(start, start + perPage),
    total: items.length,
    page,
    per_page: perPage,
  }
}

export async function getConversation(
  conversationId: string,
  _signal?: AbortSignal,
): Promise<ConversationDetail> {
  const found = mockConversations.find((c) => c.id === conversationId)
  if (!found) throw new ApiError(404, "not_found", "Conversation not found.")
  return { ...found, messages: [...found.messages] }
}

export async function takeoverConversation(conversationId: string): Promise<Conversation> {
  const index = mockConversations.findIndex((c) => c.id === conversationId)
  if (index === -1) throw new ApiError(404, "not_found", "Conversation not found.")
  mockConversations[index] = {
    ...mockConversations[index],
    status: "in_progress",
    assigned_user_id: "mem-1",
  }
  const { messages: _messages, ...rest } = mockConversations[index]
  return rest
}

export async function replyToConversation(
  conversationId: string,
  content: string,
): Promise<Message> {
  const index = mockConversations.findIndex((c) => c.id === conversationId)
  if (index === -1) throw new ApiError(404, "not_found", "Conversation not found.")
  const now = new Date().toISOString()
  const message: Message = {
    id: `msg-${Date.now()}`,
    role: "human",
    content,
    citations: [],
    created_at: now,
  }
  mockConversations[index] = {
    ...mockConversations[index],
    last_message_at: now,
    messages: [...mockConversations[index].messages, message],
  }
  return message
}

export async function resolveConversation(
  conversationId: string,
  resolution: "ai" | "human" | "unresolved" = "human",
): Promise<Conversation> {
  const index = mockConversations.findIndex((c) => c.id === conversationId)
  if (index === -1) throw new ApiError(404, "not_found", "Conversation not found.")
  const now = new Date().toISOString()
  mockConversations[index] = {
    ...mockConversations[index],
    status: "resolved",
    resolution,
    ended_at: now,
  }
  const { messages: _messages, ...rest } = mockConversations[index]
  return rest
}

export async function listHandoffs(
  status?: string,
  _signal?: AbortSignal,
): Promise<Handoff[]> {
  if (status) return mockHandoffs.filter((h) => h.status === status)
  return [...mockHandoffs]
}

export async function listCalls(limit = 100, _signal?: AbortSignal): Promise<Call[]> {
  return mockCalls.slice(0, limit)
}

export async function createTestVoiceSession(agentId: string): Promise<VoiceSession> {
  return {
    room_name: `demo-room-${agentId}`,
    url: "wss://demo.livekit.local",
    token: "demo-livekit-token",
    call_id: `call-${Date.now()}`,
  }
}

export async function getUsage(days = 30, _signal?: AbortSignal): Promise<UsageSummary> {
  return {
    from_date: isoAgo(days),
    to_date: new Date().toISOString(),
    metrics: [
      { metric: "chat_messages", total: 1420, events: 412 },
      { metric: "voice_minutes", total: 386, events: 64 },
      { metric: "kb_queries", total: 890, events: 890 },
    ],
  }
}

export { ApiError }

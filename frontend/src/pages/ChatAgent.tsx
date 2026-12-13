import { useEffect, useState, type FormEvent } from "react"
import {
  Bot,
  Check,
  Code2,
  Copy,
  KeyRound,
  Plus,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react"
import { WorkflowCanvas, type CanvasNodeKey } from "@/components/agent-builder/WorkflowCanvas"
import {
  AddToolDialog,
  NodeInspector,
  type BuilderDraftState,
} from "@/components/agent-builder/NodeInspector"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { useSupportData } from "@/hooks/use-support-data"
import { errorMessage } from "@/lib/api"
import {
  createAgent,
  createWidget,
  listAgents,
  listDocuments,
  listKnowledgeBases,
  listWidgets,
  publishAgent,
  rotateWidgetKey,
  testChatAgent,
  toggleAgent,
  updateAgentConfig,
  updateWidget,
} from "@/lib/support-api"
import type { Agent, AgentConfig, KnowledgeDocument, Widget } from "@/lib/support-types"
import { cn } from "@/lib/utils"

/* -------------------------------- templates -------------------------------- */

const CHAT_TEMPLATES = [
  {
    id: "support",
    label: "General Support",
    greeting: "Hi there! How can I help you today?",
    prompt:
      "You are a friendly, concise customer support specialist. Answer using verified knowledge base articles, call tools when checking orders, and escalate when unsure.",
    suggestions: ["Track my order", "Reset my password", "Talk to support"],
    tools: ["order_lookup", "create_ticket"],
  },
  {
    id: "billing",
    label: "Billing & Orders",
    greeting: "Welcome! Ask me about invoices, plans, or order status.",
    prompt:
      "You are a billing and order support assistant. Help customers check subscription details, invoices, and refund eligibility.",
    suggestions: ["Download latest invoice", "Update payment method", "Refund policy"],
    tools: ["order_lookup", "process_refund"],
  },
  {
    id: "technical",
    label: "Technical Triage",
    greeting: "Hi! Describe the issue or error you're seeing and I'll help troubleshoot.",
    prompt:
      "You are a technical support specialist. Ask clarifying questions, guide users step-by-step, and create structured tickets for engineering escalations.",
    suggestions: ["API authentication 401", "Webhook setup", "SSO configuration"],
    tools: ["create_ticket", "crm_sync"],
  },
] as const

interface PreviewMsg {
  id: string
  role: "user" | "assistant"
  text: string
  citations?: Array<{ title?: string; score?: number | null }>
  tools?: string[]
  handoff?: boolean
  blocked?: boolean
  error?: boolean
}

const emptyDraft: BuilderDraftState = {
  name: "",
  greeting: "",
  systemPrompt: "",
  modelId: "platform-default",
  temperature: 0.3,
  maxTokens: 1024,
  suggestionsText: "",
  voiceId: "rachel",
  voiceSpeed: 1.0,
  language: "en-US",
  recordingEnabled: true,
  transferNumber: "",
  selectedKbs: [],
  selectedDocs: [],
  topK: 4,
  minScore: 0.25,
  toolIds: [],
  piiRedaction: true,
  blockedTopics: [],
  maxHandoffs: 2,
  escalationEnabled: true,
  confidenceThreshold: 0.6,
  keywordsText: "",
}

/* ----------------------------------- page ---------------------------------- */

export function ChatAgent() {
  const data = useSupportData("chat-agent-builder", async (signal) => {
    const [agents, kbs, widgets] = await Promise.all([
      listAgents(signal),
      listKnowledgeBases(signal),
      listWidgets(signal),
    ])
    const docsByKb = await Promise.all(
      kbs.map((kb) => listDocuments(kb.id, signal).catch(() => [] as KnowledgeDocument[])),
    )
    return {
      agents: agents.filter((a) => a.type === "chat"),
      kbs,
      documents: docsByKb.flat(),
      widgets,
    }
  })

  const chatAgents = data.data?.agents ?? []
  const kbs = data.data?.kbs ?? []
  const kbDocuments = data.data?.documents ?? []
  const widgets = data.data?.widgets ?? []

  const [selectedId, setSelectedId] = useState<string>("")
  const activeAgent: Agent | undefined =
    chatAgents.find((a) => a.id === selectedId) ?? chatAgents[0]

  // Canvas & Floating Drawer state
  const [selectedNode, setSelectedNode] = useState<CanvasNodeKey | null>("agent")
  const [panelTab, setPanelTab] = useState<"configure" | "test" | null>("configure")
  const [addToolOpen, setAddToolOpen] = useState(false)

  // Editable draft state
  const [draft, setDraft] = useState<BuilderDraftState>(emptyDraft)
  const [dirty, setDirty] = useState(false)

  // Save / Publish / Status
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [bannerMsg, setBannerMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null)

  // Create new agent modal
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState("")
  const [templateId, setTemplateId] = useState<string>("support")
  const [creating, setCreating] = useState(false)

  // Live Chat Test Sandbox (Draft)
  const [messages, setMessages] = useState<PreviewMsg[]>([])
  const [input, setInput] = useState("")
  const [sending, setSending] = useState(false)

  // Embed Widget Modal
  const [widgetOpen, setWidgetOpen] = useState(false)
  const [originsText, setOriginsText] = useState("*")
  const [savingWidget, setSavingWidget] = useState(false)
  const [copiedSnippet, setCopiedSnippet] = useState(false)

  const activeWidget: Widget | undefined = activeAgent
    ? widgets.find((w) => w.agent_id === activeAgent.id)
    : undefined

  useEffect(() => {
    if (!activeAgent) return
    const cfg = activeAgent.draft_config
    const welcome =
      cfg.chat?.welcome_message ??
      cfg.instructions?.first_message ??
      "Hi there! How can I help you today?"

    setDraft({
      ...emptyDraft,
      name: activeAgent.name,
      greeting: welcome,
      systemPrompt: cfg.instructions?.system_prompt ?? "",
      modelId: cfg.model?.model_id ?? "platform-default",
      temperature: cfg.model?.temperature ?? 0.3,
      maxTokens: cfg.model?.max_tokens ?? 1024,
      suggestionsText: (cfg.chat?.suggested_messages ?? []).join(", "),
      selectedKbs: cfg.knowledge?.kb_ids ?? [],
      selectedDocs: cfg.knowledge?.document_ids ?? [],
      topK: cfg.knowledge?.top_k ?? 4,
      minScore: cfg.knowledge?.min_score ?? 0.25,
      toolIds: cfg.tools?.tool_ids ?? [],
      piiRedaction: cfg.guardrails?.pii_redaction ?? true,
      blockedTopics: cfg.guardrails?.blocked_topics ?? [],
      maxHandoffs: cfg.guardrails?.max_handoffs ?? 2,
      escalationEnabled: cfg.escalation?.enabled ?? true,
      confidenceThreshold: cfg.escalation?.confidence_threshold ?? 0.6,
      keywordsText: (cfg.escalation?.keywords ?? []).join(", "),
    })
    setDirty(false)
    setBannerMsg(null)
    setMessages([{ id: "welcome", role: "assistant", text: welcome }])
  }, [activeAgent?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (activeWidget) {
      setOriginsText(activeWidget.allowed_origins.join(", "))
    } else {
      setOriginsText("*")
    }
  }, [activeWidget?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const patchDraft = (patch: Partial<BuilderDraftState>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
    setDirty(true)
  }

  const toggleTool = (toolId: string) => {
    const next = draft.toolIds.includes(toolId)
      ? draft.toolIds.filter((id) => id !== toolId)
      : [...draft.toolIds, toolId]
    patchDraft({ toolIds: next })
    if (selectedNode === `tool:${toolId}` && !next.includes(toolId)) {
      setSelectedNode("agent")
    }
  }

  const selectCanvasNode = (node: CanvasNodeKey) => {
    setSelectedNode(node)
    setPanelTab("configure")
  }

  const buildConfig = (): AgentConfig => {
    const base = activeAgent?.draft_config
    const suggestions = draft.suggestionsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
    const keywords = draft.keywordsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)

    return {
      identity: { ...base?.identity, name: draft.name.trim() || "Chat Agent" },
      instructions: {
        ...base?.instructions,
        first_message: draft.greeting.trim(),
        system_prompt: draft.systemPrompt.trim(),
      },
      model: {
        provider: "openrouter",
        model_id: draft.modelId,
        temperature: draft.temperature,
        max_tokens: draft.maxTokens,
      },
      knowledge: {
        kb_ids: draft.selectedKbs,
        document_ids: draft.selectedDocs ?? [],
        top_k: draft.topK,
        min_score: draft.minScore,
      },
      tools: { tool_ids: draft.toolIds },
      guardrails: {
        pii_redaction: draft.piiRedaction,
        blocked_topics: draft.blockedTopics,
        max_handoffs: draft.maxHandoffs,
      },
      chat: {
        welcome_message: draft.greeting.trim(),
        suggested_messages: suggestions,
      },
      voice: base?.voice ?? {},
      escalation: {
        enabled: draft.escalationEnabled,
        confidence_threshold: draft.confidenceThreshold,
        keywords,
      },
    }
  }

  const handleSave = async () => {
    if (!activeAgent) return
    setSaving(true)
    setBannerMsg(null)
    try {
      await updateAgentConfig(activeAgent.id, buildConfig())
      setDirty(false)
      setBannerMsg({ type: "ok", text: "Draft saved." })
      data.reload()
    } catch (err) {
      setBannerMsg({ type: "err", text: errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  const handlePublish = async () => {
    if (!activeAgent) return
    setPublishing(true)
    setBannerMsg(null)
    try {
      if (dirty) {
        await updateAgentConfig(activeAgent.id, buildConfig())
      }
      const ver = await publishAgent(activeAgent.id, "Published from Chat Agent Canvas")
      setDirty(false)
      setBannerMsg({ type: "ok", text: `Published v${ver.version} live.` })
      data.reload()
    } catch (err) {
      setBannerMsg({ type: "err", text: errorMessage(err) })
    } finally {
      setPublishing(false)
    }
  }

  const handleToggleOnline = async (online: boolean) => {
    if (!activeAgent) return
    try {
      await toggleAgent(activeAgent.id, online)
      data.reload()
    } catch (err) {
      setBannerMsg({ type: "err", text: errorMessage(err) })
    }
  }

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    const tpl = CHAT_TEMPLATES.find((t) => t.id === templateId) ?? CHAT_TEMPLATES[0]
    setCreating(true)
    try {
      const created = await createAgent({ name: newName.trim(), type: "chat" })
      await updateAgentConfig(created.id, {
        identity: { name: newName.trim() },
        instructions: { first_message: tpl.greeting, system_prompt: tpl.prompt },
        model: {
          provider: "openrouter",
          model_id: "platform-default",
          temperature: 0.3,
          max_tokens: 1024,
        },
        knowledge: { kb_ids: kbs[0] ? [kbs[0].id] : [], top_k: 4, min_score: 0.25 },
        tools: { tool_ids: [...tpl.tools] },
        guardrails: {
          pii_redaction: true,
          blocked_topics: ["competitor_pricing", "internal_salaries"],
          max_handoffs: 2,
        },
        chat: { welcome_message: tpl.greeting, suggested_messages: [...tpl.suggestions] },
        voice: {},
        escalation: {
          enabled: true,
          confidence_threshold: 0.6,
          keywords: ["refund", "manager", "urgent"],
        },
      })
      setSelectedId(created.id)
      setNewName("")
      setCreateOpen(false)
      data.reload()
    } catch (err) {
      setBannerMsg({ type: "err", text: errorMessage(err) })
    } finally {
      setCreating(false)
    }
  }

  const sendTestMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim()
    if (!trimmed || sending || !activeAgent) return

    const history = messages
      .filter((m) => m.id !== "welcome" && !m.error)
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.text }))

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text: trimmed }])
    setInput("")
    setSending(true)

    try {
      const res = await testChatAgent(activeAgent.id, {
        query: trimmed,
        history,
        override_config: buildConfig(),
      })

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.answer,
          citations: res.citations,
          tools: res.tool_calls.map((t) => t.name),
          handoff: res.handoff,
          blocked: res.blocked,
        },
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: errorMessage(err),
          error: true,
        },
      ])
    } finally {
      setSending(false)
    }
  }

  const resetChat = () => {
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        text: draft.greeting || "Hi there! How can I help you today?",
      },
    ])
  }

  const ensureAndSaveWidget = async () => {
    if (!activeAgent) return
    setSavingWidget(true)
    const origins = originsText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
    try {
      if (!activeWidget) {
        await createWidget({
          agent_id: activeAgent.id,
          name: `${draft.name || activeAgent.name} Widget`,
          allowed_origins: origins.length ? origins : ["*"],
          greeting: draft.greeting || "Hi! How can I help?",
        })
      } else {
        await updateWidget(activeWidget.id, {
          allowed_origins: origins.length ? origins : ["*"],
          greeting: draft.greeting || "Hi! How can I help?",
        })
      }
      data.reload()
    } catch (err) {
      setBannerMsg({ type: "err", text: errorMessage(err) })
    } finally {
      setSavingWidget(false)
    }
  }

  const handleRotateWidgetKey = async () => {
    if (!activeWidget) return
    setSavingWidget(true)
    try {
      await rotateWidgetKey(activeWidget.id)
      data.reload()
    } catch (err) {
      setBannerMsg({ type: "err", text: errorMessage(err) })
    } finally {
      setSavingWidget(false)
    }
  }

  const apiBase =
    (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ||
    (typeof window !== "undefined" ? window.location.origin : "")
  const embedSnippet = activeWidget
    ? `<script src="${apiBase}/v1/public/widget.js" data-key="${activeWidget.public_key}" async></script>`
    : ""

  const suggestedList = draft.suggestionsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3)

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-5 sm:px-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-[#eff6ff] text-[#2563eb]">
            <Bot className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#0f172a]">
                Chat Agent Builder
              </h1>
              {activeAgent?.published_version !== null && activeAgent && (
                <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#475569]">
                  v{activeAgent.published_version} live
                </span>
              )}
            </div>
            <p className="text-[12.5px] text-[#64748b]">
              Design your chat workflow, attach tools, enforce guardrails, and test live.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeAgent && (
            <>
              {chatAgents.length > 1 && (
                <select
                  value={activeAgent.id}
                  onChange={(e) => setSelectedId(e.target.value)}
                  aria-label="Select chat agent"
                  className="h-9 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] font-medium text-[#0f172a] outline-none focus:border-[#2563eb]"
                >
                  {chatAgents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              )}

              <div className="flex h-9 items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-3">
                <span className="text-[12px] font-medium text-[#475569]">
                  {activeAgent.status === "active" ? "Active" : "Paused"}
                </span>
                <Switch
                  checked={activeAgent.status === "active"}
                  onCheckedChange={(checked) => void handleToggleOnline(checked)}
                  aria-label="Toggle chat agent active status"
                />
              </div>
            </>
          )}

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3.5 text-[13px] font-medium text-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:bg-[#f8fafc] hover:text-[#0f172a]"
              >
                <Plus className="size-4" />
                New Agent
              </button>
            </DialogTrigger>
            <DialogContent
              title="Create Chat Agent"
              description="Start with a name and an enterprise starter template."
              className="max-w-md"
            >
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                    Agent Name
                  </label>
                  <input
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g., Aria Enterprise Support"
                    className="h-10 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                    Starter Template
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    {CHAT_TEMPLATES.map((tpl) => {
                      const active = templateId === tpl.id
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => setTemplateId(tpl.id)}
                          className={cn(
                            "flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-[13px] transition-colors",
                            active
                              ? "border-[#2563eb] bg-[#eff6ff] font-medium text-[#1d4ed8]"
                              : "border-[#e2e8f0] bg-white text-[#334155] hover:bg-[#f8fafc]",
                          )}
                        >
                          <span>{tpl.label}</span>
                          {active && <Check className="size-4 text-[#2563eb]" />}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={creating || !newName.trim()}
                  className="h-10 w-full rounded-lg bg-[#2563eb] text-[13px] font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                >
                  {creating ? "Creating..." : "Create Chat Agent"}
                </button>
              </form>
            </DialogContent>
          </Dialog>

          {activeAgent && (
            <>
              <button
                type="button"
                onClick={() => setWidgetOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3.5 text-[13px] font-medium text-[#334155] transition-colors hover:bg-[#f8fafc]"
              >
                <Code2 className="size-3.5 text-[#475569]" />
                Embed Widget
              </button>
              <button
                type="button"
                onClick={() => setPanelTab(panelTab === "test" ? null : "test")}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-[13px] font-medium transition-colors",
                  panelTab === "test"
                    ? "border-[#2563eb] bg-[#eff6ff] text-[#1d4ed8]"
                    : "border-[#e2e8f0] bg-white text-[#334155] hover:bg-[#f8fafc]",
                )}
              >
                <Sparkles className="size-3.5 text-[#2563eb]" />
                Test Chat
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || !dirty}
                className="inline-flex h-9 items-center rounded-lg border border-[#e2e8f0] bg-white px-3.5 text-[13px] font-medium text-[#334155] transition-colors hover:bg-[#f8fafc] disabled:opacity-50"
              >
                {saving ? "Saving..." : dirty ? "Save Draft" : "Saved"}
              </button>
              <button
                type="button"
                onClick={() => void handlePublish()}
                disabled={publishing}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[13px] font-medium text-white shadow-[0_1px_2px_rgba(37,99,235,0.25)] transition-colors hover:bg-[#1d4ed8] disabled:opacity-50"
              >
                <Sparkles className="size-3.5" />
                {publishing ? "Publishing..." : "Publish"}
              </button>
            </>
          )}
        </div>
      </header>

      {bannerMsg && (
        <div
          className={cn(
            "mb-4 rounded-xl border px-4 py-2.5 text-[13px]",
            bannerMsg.type === "ok"
              ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#15803d]"
              : "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]",
          )}
        >
          {bannerMsg.text}
        </div>
      )}

      {activeAgent ? (
        <div className="relative">
          {/* Full-width Draggable & Zoomable n8n-style Canvas */}
          <WorkflowCanvas
            mode="chat"
            agentName={draft.name}
            modelId={draft.modelId}
            kbCount={draft.selectedKbs.length}
            docCount={(draft.selectedDocs ?? []).length}
            toolIds={draft.toolIds}
            piiRedaction={draft.piiRedaction}
            blockedTopicsCount={draft.blockedTopics.length}
            escalationEnabled={draft.escalationEnabled}
            selectedNode={selectedNode}
            onSelectNode={selectCanvasNode}
            onOpenAddTool={() => setAddToolOpen(true)}
          />

          {/* Floating Right-Side Drawer (Inspector or Live Test) */}
          {panelTab && (
            <aside className="mt-4 flex flex-col overflow-hidden rounded-[16px] border border-[#e2e8f0] bg-white shadow-[0_12px_36px_-10px_rgba(15,23,42,0.16)] lg:absolute lg:bottom-4 lg:right-4 lg:top-4 lg:z-30 lg:mt-0 lg:w-[375px]">
              <div className="flex items-center justify-between border-b border-[#e8ebf1] bg-[#fafbfc] px-2 py-1.5">
                <div className="grid flex-1 grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setPanelTab("configure")}
                    className={cn(
                      "inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-medium transition-colors",
                      panelTab === "configure"
                        ? "bg-white text-[#0f172a] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                        : "text-[#64748b] hover:text-[#0f172a]",
                    )}
                  >
                    <SlidersHorizontal className="size-3.5" />
                    Configure
                  </button>
                  <button
                    type="button"
                    onClick={() => setPanelTab("test")}
                    className={cn(
                      "inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-medium transition-colors",
                      panelTab === "test"
                        ? "bg-white text-[#0f172a] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                        : "text-[#64748b] hover:text-[#0f172a]",
                    )}
                  >
                    <Sparkles className="size-3.5 text-[#2563eb]" />
                    Test Chat
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setPanelTab(null)}
                  aria-label="Close drawer"
                  className="ml-1 flex size-7 items-center justify-center rounded-lg text-[#94a3b8] hover:bg-[#eef2f7] hover:text-[#334155]"
                >
                  <X className="size-4" />
                </button>
              </div>

              {panelTab === "configure" ? (
                <div className="flex-1 overflow-y-auto p-5">
                  <NodeInspector
                    mode="chat"
                    selectedNode={selectedNode ?? "agent"}
                    draft={draft}
                    kbs={kbs}
                    documents={kbDocuments}
                    onRefreshKnowledge={data.reload}
                    onChange={patchDraft}
                    onOpenAddTool={() => setAddToolOpen(true)}
                  />
                </div>
              ) : (
                <div className="flex flex-1 flex-col overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[#f1f5f9] px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#475569]">
                      <span className="size-2 rounded-full bg-[#10b981]" />
                      Draft LangGraph Sandbox
                    </span>
                    <button
                      type="button"
                      onClick={resetChat}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#64748b] hover:text-[#0f172a]"
                    >
                      <RotateCcw className="size-3" />
                      Reset
                    </button>
                  </div>

                  <div className="flex-1 space-y-3 overflow-y-auto p-4">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
                      >
                        <div
                          className={cn(
                            "max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed",
                            m.role === "user"
                              ? "bg-[#2563eb] text-white"
                              : m.error
                                ? "border border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
                                : "bg-[#f1f5f9] text-[#0f172a]",
                          )}
                        >
                          <p className="whitespace-pre-wrap">{m.text}</p>
                          {(m.tools?.length || m.citations?.length || m.handoff || m.blocked) && (
                            <div className="mt-2 flex flex-wrap gap-1 border-t border-black/10 pt-1.5">
                              {m.handoff && (
                                <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10.5px] font-medium text-[#92400e]">
                                  Human Handoff
                                </span>
                              )}
                              {m.blocked && (
                                <span className="rounded-full bg-[#fee2e2] px-2 py-0.5 text-[10.5px] font-medium text-[#b91c1c]">
                                  Guardrail Blocked
                                </span>
                              )}
                              {m.tools?.map((tool) => (
                                <span
                                  key={tool}
                                  className="rounded-full bg-[#ffedd5] px-2 py-0.5 font-mono text-[10px] text-[#c2410c]"
                                >
                                  tool:{tool}
                                </span>
                              ))}
                              {m.citations?.slice(0, 2).map((cit, idx) => (
                                <span
                                  key={idx}
                                  className="rounded-full bg-[#dbeafe] px-2 py-0.5 text-[10px] font-medium text-[#1d4ed8]"
                                >
                                  {cit.title || `Source ${idx + 1}`}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                    {sending && (
                      <div className="flex justify-start">
                        <div className="rounded-2xl bg-[#f1f5f9] px-3.5 py-2.5 text-[12.5px] text-[#64748b]">
                          Thinking...
                        </div>
                      </div>
                    )}
                  </div>

                  {suggestedList.length > 0 && messages.length <= 2 && (
                    <div className="flex flex-wrap gap-1.5 border-t border-[#f1f5f9] px-4 py-2.5">
                      {suggestedList.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => void sendTestMessage(s)}
                          className="rounded-full border border-[#e2e8f0] bg-[#fafbfc] px-2.5 py-1 text-[11.5px] font-medium text-[#334155] hover:border-[#bfdbfe] hover:bg-[#eff6ff] hover:text-[#1d4ed8]"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      void sendTestMessage(input)
                    }}
                    className="flex items-center gap-2 border-t border-[#e8ebf1] p-3"
                  >
                    <input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder="Test a customer message..."
                      aria-label="Test chat message"
                      className="h-9 min-w-0 flex-1 rounded-lg border border-[#e2e8f0] px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb]"
                    />
                    <button
                      type="submit"
                      disabled={!input.trim() || sending}
                      aria-label="Send test message"
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#2563eb] text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                    >
                      <Send className="size-4" />
                    </button>
                  </form>
                </div>
              )}
            </aside>
          )}
        </div>
      ) : (
        <div className="rounded-[14px] border border-dashed border-[#cbd5e1] bg-white px-6 py-16 text-center">
          <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-[#eff6ff] text-[#2563eb]">
            <Bot className="size-5" />
          </div>
          <h2 className="mt-4 text-[16px] font-semibold text-[#0f172a]">No Chat Agents yet</h2>
          <p className="mt-1 text-[13px] text-[#64748b]">
            Create your first chat agent in seconds using a starter template.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[13px] font-medium text-white hover:bg-[#1d4ed8]"
          >
            <Plus className="size-4" />
            Create Chat Agent
          </button>
        </div>
      )}

      <AddToolDialog
        open={addToolOpen}
        onOpenChange={setAddToolOpen}
        selectedToolIds={draft.toolIds}
        onToggleTool={toggleTool}
      />

      <Dialog open={widgetOpen} onOpenChange={setWidgetOpen}>
        <DialogContent
          title="Embed Website Chat Widget"
          description="Install the live widget on any customer-facing website. Serves the latest published agent version."
          className="max-w-lg"
        >
          <div className="space-y-4">
            {activeAgent && !activeAgent.published_version && (
              <div className="rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-[12px] text-[#92400e]">
                Publish this agent first before live website visitors can start a widget session.
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                Allowed Origins (comma-separated, or * for any)
              </label>
              <input
                value={originsText}
                onChange={(e) => setOriginsText(e.target.value)}
                placeholder="https://yoursite.com, http://localhost:5173"
                className="h-9.5 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb]"
              />
            </div>

            {activeWidget ? (
              <>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-[12px] font-medium text-[#475569]">
                      Embed Script Snippet
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(embedSnippet)
                        setCopiedSnippet(true)
                        setTimeout(() => setCopiedSnippet(false), 1800)
                      }}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#2563eb] hover:underline"
                    >
                      <Copy className="size-3.5" />
                      {copiedSnippet ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3 font-mono text-[11.5px] text-[#0f172a]">
                    {embedSnippet}
                  </pre>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={savingWidget}
                    onClick={() => void handleRotateWidgetKey()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[12.5px] font-medium text-[#334155] hover:bg-[#f8fafc] disabled:opacity-50"
                  >
                    <KeyRound className="size-3.5" />
                    Rotate Key
                  </button>
                  <button
                    type="button"
                    disabled={savingWidget}
                    onClick={() => void ensureAndSaveWidget()}
                    className="inline-flex h-9 items-center rounded-lg bg-[#2563eb] px-4 text-[12.5px] font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                  >
                    {savingWidget ? "Saving..." : "Save Widget Settings"}
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                disabled={savingWidget}
                onClick={() => void ensureAndSaveWidget()}
                className="h-10 w-full rounded-lg bg-[#2563eb] text-[13px] font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-50"
              >
                {savingWidget ? "Creating Widget..." : "Generate Embed Widget"}
              </button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

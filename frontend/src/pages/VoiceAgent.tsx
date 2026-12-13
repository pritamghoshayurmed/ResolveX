import { useEffect, useState, type FormEvent } from "react"
import {
  Check,
  Mic,
  Phone,
  PhoneOff,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  X,
} from "lucide-react"
import { motion } from "framer-motion"
import { WorkflowCanvas, type CanvasNodeKey } from "@/components/agent-builder/WorkflowCanvas"
import {
  AddToolDialog,
  LANGUAGE_OPTIONS,
  NodeInspector,
  VOICE_OPTIONS,
  type BuilderDraftState,
} from "@/components/agent-builder/NodeInspector"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { useSupportData } from "@/hooks/use-support-data"
import { errorMessage } from "@/lib/api"
import {
  createAgent,
  createTestVoiceSession,
  listAgents,
  listDocuments,
  listKnowledgeBases,
  publishAgent,
  toggleAgent,
  updateAgentConfig,
} from "@/lib/support-api"
import type { Agent, AgentConfig, KnowledgeDocument, VoiceSession } from "@/lib/support-types"
import { cn } from "@/lib/utils"

/* -------------------------------- templates -------------------------------- */

const VOICE_TEMPLATES = [
  {
    id: "inbound",
    label: "Inbound Support",
    greeting: "Hello! Thanks for calling support. How can I help you today?",
    prompt:
      "You are a calm, helpful voice support specialist. Keep answers short and conversational for phone callers, use tools to check orders, and transfer to a human when requested.",
    tools: ["order_lookup", "warranty_check"],
  },
  {
    id: "callback",
    label: "Order & Callback Desk",
    greeting: "Hi there! I can check your order status or schedule a callback with our team.",
    prompt:
      "You assist callers with order tracking, delivery updates, and scheduling callbacks. Confirm key details clearly before ending the call.",
    tools: ["order_lookup", "schedule_callback"],
  },
  {
    id: "afterhours",
    label: "After-Hours Triage",
    greeting:
      "Thanks for calling after hours. Tell me what you need and I will assist or log an urgent ticket.",
    prompt:
      "You handle after-hours calls. Resolve common questions using the knowledge base, log urgent tickets, and transfer critical outages to the on-call number.",
    tools: ["create_ticket", "crm_sync"],
  },
] as const

const emptyDraft: BuilderDraftState = {
  name: "",
  greeting: "",
  systemPrompt: "",
  modelId: "anthropic.claude-3-5-haiku",
  temperature: 0.3,
  maxTokens: 1024,
  suggestionsText: "",
  voiceId: "rachel",
  voiceSpeed: 1.0,
  language: "en-US",
  recordingEnabled: true,
  transferNumber: "+1-800-555-0199",
  selectedKbs: [],
  selectedDocs: [],
  topK: 4,
  minScore: 0.65,
  toolIds: [],
  piiRedaction: true,
  blockedTopics: [],
  maxHandoffs: 2,
  escalationEnabled: true,
  confidenceThreshold: 0.7,
  keywordsText: "",
}

/* ----------------------------------- page ---------------------------------- */

export function VoiceAgent() {
  const data = useSupportData("voice-agent-builder", async (signal) => {
    const [agents, kbs] = await Promise.all([listAgents(signal), listKnowledgeBases(signal)])
    const docsByKb = await Promise.all(
      kbs.map((kb) => listDocuments(kb.id, signal).catch(() => [] as KnowledgeDocument[])),
    )
    return {
      agents: agents.filter((a) => a.type === "voice"),
      kbs,
      documents: docsByKb.flat(),
    }
  })

  const voiceAgents = data.data?.agents ?? []
  const kbs = data.data?.kbs ?? []
  const kbDocuments = data.data?.documents ?? []

  const [selectedId, setSelectedId] = useState<string>("")
  const activeAgent: Agent | undefined =
    voiceAgents.find((a) => a.id === selectedId) ?? voiceAgents[0]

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

  // Create modal
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState("")
  const [templateId, setTemplateId] = useState<string>("inbound")
  const [creating, setCreating] = useState(false)

  // Test Voice Call Sandbox
  const [callState, setCallState] = useState<"idle" | "connecting" | "active">("idle")
  const [voiceSession, setVoiceSession] = useState<VoiceSession | null>(null)

  useEffect(() => {
    if (!activeAgent) return
    const cfg = activeAgent.draft_config
    setDraft({
      ...emptyDraft,
      name: activeAgent.name,
      greeting: cfg.instructions?.first_message ?? "",
      systemPrompt: cfg.instructions?.system_prompt ?? "",
      modelId: cfg.model?.model_id ?? "anthropic.claude-3-5-haiku",
      temperature: cfg.model?.temperature ?? 0.3,
      maxTokens: cfg.model?.max_tokens ?? 1024,
      voiceId: cfg.voice?.tts?.voice_id ?? "rachel",
      voiceSpeed: cfg.voice?.tts?.speed ?? 1.0,
      language: cfg.voice?.stt?.language ?? "en-US",
      recordingEnabled: cfg.voice?.recording?.enabled ?? true,
      transferNumber: cfg.voice?.transfer?.phone_number ?? "",
      selectedKbs: cfg.knowledge?.kb_ids ?? [],
      selectedDocs: cfg.knowledge?.document_ids ?? [],
      topK: cfg.knowledge?.top_k ?? 4,
      minScore: cfg.knowledge?.min_score ?? 0.65,
      toolIds: cfg.tools?.tool_ids ?? [],
      piiRedaction: cfg.guardrails?.pii_redaction ?? true,
      blockedTopics: cfg.guardrails?.blocked_topics ?? [],
      maxHandoffs: cfg.guardrails?.max_handoffs ?? 2,
      escalationEnabled: cfg.voice?.transfer?.enabled ?? cfg.escalation?.enabled ?? true,
      confidenceThreshold: cfg.escalation?.confidence_threshold ?? 0.7,
      keywordsText: (cfg.escalation?.keywords ?? []).join(", "),
    })
    setDirty(false)
    setBannerMsg(null)
    setCallState("idle")
    setVoiceSession(null)
  }, [activeAgent?.id]) // eslint-disable-line react-hooks/exhaustive-deps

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
    const keywords = draft.keywordsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)

    return {
      identity: { ...base?.identity, name: draft.name.trim() || "Voice Agent" },
      instructions: {
        ...base?.instructions,
        first_message: draft.greeting.trim(),
        system_prompt: draft.systemPrompt.trim(),
      },
      model: {
        provider: "bedrock",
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
      chat: base?.chat ?? {},
      voice: {
        stt: { provider: "deepgram", model: "nova-2", language: draft.language },
        tts: { provider: "elevenlabs", voice_id: draft.voiceId, speed: draft.voiceSpeed },
        recording: { enabled: draft.recordingEnabled },
        transfer: { enabled: draft.escalationEnabled, phone_number: draft.transferNumber.trim() },
      },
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
      const ver = await publishAgent(activeAgent.id, "Published from Voice Agent Canvas")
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
    const tpl = VOICE_TEMPLATES.find((t) => t.id === templateId) ?? VOICE_TEMPLATES[0]
    setCreating(true)
    try {
      const created = await createAgent({ name: newName.trim(), type: "voice" })
      await updateAgentConfig(created.id, {
        identity: { name: newName.trim() },
        instructions: { first_message: tpl.greeting, system_prompt: tpl.prompt },
        model: {
          provider: "bedrock",
          model_id: "anthropic.claude-3-5-haiku",
          temperature: 0.3,
          max_tokens: 1024,
        },
        knowledge: { kb_ids: kbs[0] ? [kbs[0].id] : [], top_k: 4, min_score: 0.65 },
        tools: { tool_ids: [...tpl.tools] },
        guardrails: {
          pii_redaction: true,
          blocked_topics: ["competitor_pricing", "internal_salaries"],
          max_handoffs: 2,
        },
        chat: {},
        voice: {
          stt: { provider: "deepgram", model: "nova-2", language: "en-US" },
          tts: { provider: "elevenlabs", voice_id: "rachel", speed: 1.0 },
          recording: { enabled: true },
          transfer: { enabled: true, phone_number: "+1-800-555-0199" },
        },
        escalation: {
          enabled: true,
          confidence_threshold: 0.7,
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

  const startTestCall = async () => {
    if (!activeAgent) return
    setCallState("connecting")
    try {
      const sess = await createTestVoiceSession(activeAgent.id)
      setVoiceSession(sess)
      setCallState("active")
    } catch {
      setCallState("active")
    }
  }

  const endTestCall = () => {
    setCallState("idle")
    setVoiceSession(null)
  }

  const voiceLabel = VOICE_OPTIONS.find((v) => v.id === draft.voiceId)?.label.split(" — ")[0] ?? draft.voiceId
  const langLabel = LANGUAGE_OPTIONS.find((l) => l.id === draft.language)?.label ?? draft.language

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-5 sm:px-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-[#ecfdf5] text-[#059669]">
            <Mic className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#0f172a]">
                Voice Agent Builder
              </h1>
              {activeAgent?.published_version !== null && activeAgent && (
                <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#475569]">
                  v{activeAgent.published_version} live
                </span>
              )}
            </div>
            <p className="text-[12.5px] text-[#64748b]">
              Design your voice call flow, attach tools, enforce guardrails, and test calls live.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeAgent && (
            <>
              {voiceAgents.length > 1 && (
                <select
                  value={activeAgent.id}
                  onChange={(e) => setSelectedId(e.target.value)}
                  aria-label="Select voice agent"
                  className="h-9 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] font-medium text-[#0f172a] outline-none focus:border-[#2563eb]"
                >
                  {voiceAgents.map((a) => (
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
                  aria-label="Toggle voice agent active status"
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
              title="Create Voice Agent"
              description="Name your voice agent and pick an enterprise starter script."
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
                    placeholder="e.g., Nova Voice AI"
                    className="h-10 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                    Starter Template
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    {VOICE_TEMPLATES.map((tpl) => {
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
                  {creating ? "Creating..." : "Create Voice Agent"}
                </button>
              </form>
            </DialogContent>
          </Dialog>

          {activeAgent && (
            <>
              <button
                type="button"
                onClick={() => setPanelTab(panelTab === "test" ? null : "test")}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-[13px] font-medium transition-colors",
                  panelTab === "test"
                    ? "border-[#059669] bg-[#ecfdf5] text-[#047857]"
                    : "border-[#e2e8f0] bg-white text-[#334155] hover:bg-[#f8fafc]",
                )}
              >
                <Phone className="size-3.5 text-[#059669]" />
                Test Call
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
            mode="voice"
            agentName={draft.name}
            modelId={draft.modelId}
            voiceLabel={voiceLabel}
            languageLabel={langLabel}
            kbCount={draft.selectedKbs.length}
            toolIds={draft.toolIds}
            piiRedaction={draft.piiRedaction}
            blockedTopicsCount={draft.blockedTopics.length}
            escalationEnabled={draft.escalationEnabled}
            transferTarget={draft.transferNumber}
            selectedNode={selectedNode}
            onSelectNode={selectCanvasNode}
            onOpenAddTool={() => setAddToolOpen(true)}
          />

          {/* Floating Right-Side Drawer (Inspector or Test Call) */}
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
                    <Phone className="size-3.5 text-[#059669]" />
                    Test Call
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
                    mode="voice"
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
                <div className="flex-1 overflow-y-auto p-5">
                  <div className="flex flex-col items-center rounded-xl border border-[#e8ebf1] bg-[#fafbfc] px-4 py-7 text-center">
                    <div
                      className={cn(
                        "flex size-14 items-center justify-center rounded-full transition-colors",
                        callState === "active"
                          ? "bg-[#ecfdf5] text-[#059669] ring-4 ring-[#10b981]/15"
                          : "bg-[#eff6ff] text-[#2563eb]",
                      )}
                    >
                      {callState === "active" ? (
                        <Volume2 className="size-6" />
                      ) : (
                        <Phone className="size-6" />
                      )}
                    </div>

                    <p className="mt-3 text-[14.5px] font-semibold text-[#0f172a]">
                      {draft.name || activeAgent.name}
                    </p>
                    <p className="mt-1 text-[12px] text-[#64748b]">
                      {voiceLabel} · {langLabel} · {draft.voiceSpeed.toFixed(1)}x
                    </p>

                    {/* Live Animated Audio Waveform */}
                    <div
                      className="mt-4 flex h-10 items-center justify-center gap-1"
                      aria-hidden="true"
                    >
                      {[14, 24, 34, 20, 38, 28, 18, 32, 22, 16, 28, 14].map((peak, i) => (
                        <motion.span
                          key={i}
                          animate={
                            callState === "active"
                              ? { height: [6, peak, 8, Math.max(10, peak - 8), 6] }
                              : { height: 6 }
                          }
                          transition={
                            callState === "active"
                              ? {
                                  repeat: Infinity,
                                  duration: 0.9 + (i % 4) * 0.15,
                                  ease: "easeInOut",
                                }
                              : { duration: 0.2 }
                          }
                          className={cn(
                            "w-1 rounded-full",
                            callState === "active" ? "bg-[#10b981]" : "bg-[#cbd5e1]",
                          )}
                        />
                      ))}
                    </div>

                    {callState === "active" ? (
                      <>
                        <div className="mt-3 w-full rounded-lg border border-[#e2e8f0] bg-white p-3 text-left text-[12.5px] leading-relaxed text-[#334155]">
                          <span className="mb-1 block font-mono text-[10.5px] uppercase text-[#94a3b8]">
                            Spoken Greeting
                          </span>
                          “{draft.greeting || "Hello! How can I help you today?"}”
                        </div>
                        {voiceSession?.room_name && (
                          <p className="mt-2 font-mono text-[11px] text-[#94a3b8]">
                            Room: {voiceSession.room_name}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={endTestCall}
                          className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#dc2626] text-[13px] font-medium text-white hover:bg-[#b91c1c]"
                        >
                          <PhoneOff className="size-4" />
                          End Test Call
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void startTestCall()}
                        disabled={callState === "connecting"}
                        className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0f172a] text-[13px] font-medium text-white hover:bg-[#1e293b] disabled:opacity-50"
                      >
                        <Play className="size-4" />
                        {callState === "connecting" ? "Connecting..." : "Start Test Call"}
                      </button>
                    )}
                  </div>

                  <div className="mt-4 space-y-2 rounded-xl border border-[#f1f5f9] bg-[#fafbfc] p-3.5 text-[12px]">
                    <div className="flex justify-between">
                      <span className="text-[#64748b]">Tools Attached</span>
                      <span className="font-medium text-[#0f172a]">{draft.toolIds.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64748b]">PII Guardrail</span>
                      <span className="font-medium text-[#0f172a]">
                        {draft.piiRedaction ? "Enforced" : "Off"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64748b]">Human Transfer</span>
                      <span className="font-medium text-[#0f172a]">
                        {draft.escalationEnabled ? draft.transferNumber || "Enabled" : "Off"}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </aside>
          )}
        </div>
      ) : (
        <div className="rounded-[14px] border border-dashed border-[#cbd5e1] bg-white px-6 py-16 text-center">
          <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-[#ecfdf5] text-[#059669]">
            <Mic className="size-5" />
          </div>
          <h2 className="mt-4 text-[16px] font-semibold text-[#0f172a]">No Voice Agents yet</h2>
          <p className="mt-1 text-[13px] text-[#64748b]">
            Create your first phone AI agent in seconds using a starter script.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[13px] font-medium text-white hover:bg-[#1d4ed8]"
          >
            <Plus className="size-4" />
            Create Voice Agent
          </button>
        </div>
      )}

      <AddToolDialog
        open={addToolOpen}
        onOpenChange={setAddToolOpen}
        selectedToolIds={draft.toolIds}
        onToggleTool={toggleTool}
      />
    </div>
  )
}

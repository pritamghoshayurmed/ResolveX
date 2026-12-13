import { useState, type FormEvent } from "react"
import { Check, Database, FileText, Plus, RefreshCw, Trash2, X } from "lucide-react"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import type { KnowledgeBase, KnowledgeDocument } from "@/lib/support-types"
import { cn } from "@/lib/utils"
import { ENTERPRISE_TOOLS } from "./AgentCanvas"
import type { CanvasNodeKey } from "./WorkflowCanvas"

export const VOICE_OPTIONS = [
  { id: "rachel", label: "Rachel — Warm & Clear" },
  { id: "adam", label: "Adam — Calm & Direct" },
  { id: "bella", label: "Bella — Friendly" },
  { id: "sam", label: "Sam — Professional" },
]

export const LANGUAGE_OPTIONS = [
  { id: "en-US", label: "English (US)" },
  { id: "en-GB", label: "English (UK)" },
  { id: "es-ES", label: "Spanish" },
  { id: "fr-FR", label: "French" },
]

export interface BuilderDraftState {
  name: string
  greeting: string
  systemPrompt: string
  modelId: string
  temperature: number
  maxTokens: number
  // Chat-specific
  suggestionsText: string
  // Voice-specific
  voiceId: string
  voiceSpeed: number
  language: string
  recordingEnabled: boolean
  transferNumber: string
  // Knowledge
  selectedKbs: string[]
  selectedDocs?: string[]
  topK: number
  minScore: number
  // Tools
  toolIds: string[]
  // Guardrails
  piiRedaction: boolean
  blockedTopics: string[]
  maxHandoffs: number
  // Escalation
  escalationEnabled: boolean
  confidenceThreshold: number
  keywordsText: string
}

interface NodeInspectorProps {
  mode: "chat" | "voice"
  selectedNode: CanvasNodeKey
  draft: BuilderDraftState
  kbs: KnowledgeBase[]
  documents?: KnowledgeDocument[]
  onRefreshKnowledge?: () => void
  onChange: (patch: Partial<BuilderDraftState>) => void
  onOpenAddTool: () => void
}

export function NodeInspector({
  mode,
  selectedNode,
  draft,
  kbs,
  documents = [],
  onRefreshKnowledge,
  onChange,
  onOpenAddTool,
}: NodeInspectorProps) {
  const [newTopic, setNewTopic] = useState("")

  const addBlockedTopic = (e: FormEvent) => {
    e.preventDefault()
    const clean = newTopic.trim().toLowerCase().replace(/\s+/g, "_")
    if (!clean || draft.blockedTopics.includes(clean)) {
      setNewTopic("")
      return
    }
    onChange({ blockedTopics: [...draft.blockedTopics, clean] })
    setNewTopic("")
  }

  const removeBlockedTopic = (topic: string) => {
    onChange({ blockedTopics: draft.blockedTopics.filter((t) => t !== topic) })
  }

  const selectedDocs = draft.selectedDocs ?? []

  const toggleKb = (kbId: string) => {
    const kbDocIds = new Set(documents.filter((d) => d.kb_id === kbId).map((d) => d.id))
    const nextKbs = draft.selectedKbs.includes(kbId)
      ? draft.selectedKbs.filter((id) => id !== kbId)
      : [...draft.selectedKbs, kbId]
    const nextDocs = selectedDocs.filter((id) => !kbDocIds.has(id))
    onChange({ selectedKbs: nextKbs, selectedDocs: nextDocs })
  }

  const toggleDoc = (kbId: string, docId: string) => {
    const indexedIds = documents
      .filter((d) => d.kb_id === kbId && d.status === "indexed")
      .map((d) => d.id)
    const kbSelected = draft.selectedKbs.includes(kbId)
    const explicitForKb = selectedDocs.filter((id) => indexedIds.includes(id))
    const otherDocs = selectedDocs.filter((id) => !indexedIds.includes(id))

    if (!kbSelected) {
      onChange({
        selectedKbs: [...draft.selectedKbs, kbId],
        selectedDocs: indexedIds.length <= 1 ? otherDocs : [...otherDocs, docId],
      })
      return
    }

    if (explicitForKb.length === 0) {
      // Currently in "all indexed docs" mode; narrow to everything except docId
      const remaining = indexedIds.filter((id) => id !== docId)
      if (remaining.length === 0) {
        onChange({
          selectedKbs: draft.selectedKbs.filter((id) => id !== kbId),
          selectedDocs: otherDocs,
        })
      } else {
        onChange({
          selectedDocs: [...otherDocs, ...remaining],
        })
      }
      return
    }

    const nextForKb = explicitForKb.includes(docId)
      ? explicitForKb.filter((id) => id !== docId)
      : [...explicitForKb, docId]

    if (nextForKb.length === 0) {
      onChange({
        selectedKbs: draft.selectedKbs.filter((id) => id !== kbId),
        selectedDocs: otherDocs,
      })
    } else if (nextForKb.length >= indexedIds.length) {
      onChange({
        selectedDocs: otherDocs,
      })
    } else {
      onChange({
        selectedDocs: [...otherDocs, ...nextForKb],
      })
    }
  }

  const removeTool = (toolId: string) => {
    onChange({ toolIds: draft.toolIds.filter((id) => id !== toolId) })
  }

  const singleToolId = selectedNode.startsWith("tool:") ? selectedNode.slice(5) : null
  const singleTool = singleToolId
    ? ENTERPRISE_TOOLS.find((t) => t.id === singleToolId)
    : null

  return (
    <div className="space-y-4">
      {singleToolId && (
        <>
          <SectionTitle
            title={singleTool?.name ?? singleToolId}
            subtitle={`${singleTool?.category ?? "Custom"} Tool Node`}
          />
          <p className="text-[13px] leading-relaxed text-[#475569]">
            {singleTool?.description ?? "This tool is attached to your AI Agent."}
          </p>
          <div className="rounded-xl border border-[#e8ebf1] bg-[#fafbfc] p-3.5 text-[12px] text-[#64748b]">
            The agent automatically invokes <strong className="text-[#0f172a]">{singleTool?.name ?? singleToolId}</strong>{" "}
            when customer intent matches, logging parameters and outputs in the audit trail.
          </div>
          <button
            type="button"
            onClick={() => removeTool(singleToolId)}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#fecaca] bg-[#fef2f2] text-[12.5px] font-medium text-[#dc2626] hover:bg-[#fee2e2]"
          >
            <Trash2 className="size-3.5" />
            Remove Tool from Canvas
          </button>
        </>
      )}

      {(selectedNode as string) === "resolved" && (
        <>
          <SectionTitle
            title="Resolved Output"
            subtitle="Final response delivery and compliance logging."
          />
          <div className="rounded-xl border border-[#e8ebf1] bg-[#fafbfc] p-3.5 text-[12.5px] leading-relaxed text-[#475569]">
            Responses pass through active Guardrails before delivery. Every conversation turn,
            tool call, and citation is recorded in your workspace audit log.
          </div>
        </>
      )}
      {selectedNode === "trigger" && (
        <>
          <SectionTitle
            title={mode === "voice" ? "Inbound Call Trigger" : "Inbound Chat Trigger"}
            subtitle={
              mode === "voice"
                ? "Configure greeting, speech recognition language, and call recording."
                : "Configure the welcome message and quick-reply prompts shown to visitors."
            }
          />

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
              {mode === "voice" ? "Opening Greeting (spoken on answer)" : "Welcome Greeting"}
            </label>
            <textarea
              rows={3}
              value={draft.greeting}
              onChange={(e) => onChange({ greeting: e.target.value })}
              placeholder="Hi there! How can I help you today?"
              className="w-full rounded-lg border border-[#e2e8f0] p-2.5 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb]"
            />
          </div>

          {mode === "chat" ? (
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                Suggested Prompts (comma-separated)
              </label>
              <input
                value={draft.suggestionsText}
                onChange={(e) => onChange({ suggestionsText: e.target.value })}
                placeholder="Track my order, Warranty policy, Talk to support"
                className="h-9.5 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb]"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                  Caller Language
                </label>
                <select
                  value={draft.language}
                  onChange={(e) => onChange({ language: e.target.value })}
                  className="h-9.5 w-full rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb]"
                >
                  {LANGUAGE_OPTIONS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#e8ebf1] bg-[#fafbfc] px-3.5 py-3">
                <div>
                  <p className="text-[12.5px] font-medium text-[#0f172a]">
                    Record &amp; transcribe calls
                  </p>
                  <p className="text-[11.5px] text-[#64748b]">Save audio in Calls log</p>
                </div>
                <Switch
                  checked={draft.recordingEnabled}
                  onCheckedChange={(checked) => onChange({ recordingEnabled: checked })}
                  aria-label="Toggle call recording"
                />
              </div>
            </>
          )}
        </>
      )}

      {selectedNode === "agent" && (
        <>
          <SectionTitle
            title="AI Agent Core"
            subtitle="Set identity, system prompt, model, and response creativity."
          />

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
              Agent Name
            </label>
            <input
              value={draft.name}
              onChange={(e) => onChange({ name: e.target.value })}
              className="h-9.5 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
              System Instructions
            </label>
            <textarea
              rows={5}
              value={draft.systemPrompt}
              onChange={(e) => onChange({ systemPrompt: e.target.value })}
              placeholder="Define tone, tool usage rules, and escalation behavior..."
              className="w-full rounded-lg border border-[#e2e8f0] p-2.5 text-[12.5px] leading-relaxed text-[#0f172a] outline-none focus:border-[#2563eb]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
              Model (OpenRouter)
            </label>
            <select
              value={draft.modelId}
              onChange={(e) => onChange({ modelId: e.target.value })}
              className="h-9.5 w-full rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb]"
            >
              <option value="platform-default">Platform Default (Configured in .env)</option>
              <option value="anthropic/claude-3.5-sonnet">
                Claude 3.5 Sonnet (Best reasoning)
              </option>
              <option value="openai/gpt-4o-mini">
                GPT-4o Mini (Fast &amp; cost-efficient)
              </option>
              <option value="google/gemini-2.5-flash">
                Gemini 2.5 Flash (Low latency)
              </option>
            </select>
          </div>

          {mode === "voice" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                  Speaking Voice
                </label>
                <select
                  value={draft.voiceId}
                  onChange={(e) => onChange({ voiceId: e.target.value })}
                  className="h-9.5 w-full rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-[12.5px] text-[#0f172a] outline-none focus:border-[#2563eb]"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                  Speed ({draft.voiceSpeed.toFixed(1)}x)
                </label>
                <input
                  type="range"
                  min={0.8}
                  max={1.2}
                  step={0.1}
                  value={draft.voiceSpeed}
                  onChange={(e) => onChange({ voiceSpeed: Number(e.target.value) })}
                  className="mt-2 w-full accent-[#2563eb]"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 flex justify-between text-[12px] font-medium text-[#475569]">
                <span>Temperature</span>
                <span className="font-mono text-[#0f172a]">{draft.temperature.toFixed(1)}</span>
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={draft.temperature}
                onChange={(e) => onChange({ temperature: Number(e.target.value) })}
                className="mt-1.5 w-full accent-[#2563eb]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium text-[#475569]">
                Max Tokens
              </label>
              <input
                type="number"
                min={256}
                max={4096}
                step={128}
                value={draft.maxTokens}
                onChange={(e) => onChange({ maxTokens: Number(e.target.value) || 1024 })}
                className="h-9 w-full rounded-lg border border-[#e2e8f0] px-2.5 font-mono text-[12.5px] text-[#0f172a] outline-none focus:border-[#2563eb]"
              />
            </div>
          </div>
        </>
      )}

      {selectedNode === "knowledge" && (
        <>
          <div className="flex items-start justify-between gap-2">
            <SectionTitle
              title="Knowledge & Retrieval"
              subtitle="Select knowledge bases and indexed documents created in Knowledge Base."
            />
            {onRefreshKnowledge && (
              <button
                type="button"
                onClick={onRefreshKnowledge}
                title="Refresh knowledge bases"
                aria-label="Refresh knowledge bases"
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-[11.5px] font-medium text-[#475569] hover:bg-[#f8fafc] hover:text-[#0f172a]"
              >
                <RefreshCw className="size-3.5" />
                Refresh
              </button>
            )}
          </div>

          <div className="space-y-3">
            {kbs.length > 0 ? (
              kbs.map((kb) => {
                const kbSelected = draft.selectedKbs.includes(kb.id)
                const kbDocs = documents.filter((d) => d.kb_id === kb.id)
                const indexedDocs = kbDocs.filter((d) => d.status === "indexed")
                const explicitForKb = selectedDocs.filter((id) =>
                  indexedDocs.some((d) => d.id === id),
                )
                const totalChunks = indexedDocs.reduce((sum, d) => sum + (d.chunk_count || 0), 0)

                return (
                  <div
                    key={kb.id}
                    className={cn(
                      "overflow-hidden rounded-xl border transition-colors",
                      kbSelected
                        ? "border-[#93c5fd] bg-[#f8fbff]"
                        : "border-[#e2e8f0] bg-white",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleKb(kb.id)}
                      aria-pressed={kbSelected}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors",
                        kbSelected ? "bg-[#eff6ff]" : "hover:bg-[#f8fafc]",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Database
                          className={cn(
                            "size-4 shrink-0",
                            kbSelected ? "text-[#2563eb]" : "text-[#64748b]",
                          )}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-[#0f172a]">
                            {kb.name}
                          </p>
                          <p className="text-[11px] text-[#64748b]">
                            {indexedDocs.length > 0
                              ? `${indexedDocs.length} indexed ${indexedDocs.length === 1 ? "doc" : "docs"} · ${totalChunks} chunks`
                              : kbDocs.length > 0
                                ? `${kbDocs.length} ${kbDocs.length === 1 ? "doc" : "docs"} (indexing / not ready)`
                                : "No documents uploaded yet"}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {kbSelected && (
                          <span className="rounded-full bg-[#dbeafe] px-2 py-0.5 text-[10.5px] font-medium text-[#1d4ed8]">
                            {explicitForKb.length > 0
                              ? `${explicitForKb.length}/${indexedDocs.length}`
                              : "All"}
                          </span>
                        )}
                        <span
                          className={cn(
                            "flex size-5 items-center justify-center rounded border",
                            kbSelected
                              ? "border-[#2563eb] bg-[#2563eb] text-white"
                              : "border-[#cbd5e1] bg-white text-transparent",
                          )}
                        >
                          <Check className="size-3" />
                        </span>
                      </div>
                    </button>

                    {kbDocs.length > 0 && (
                      <div className="divide-y divide-[#f1f5f9] border-t border-[#e2e8f0] bg-white px-2 py-1">
                        {kbDocs.map((doc) => {
                          const isIndexed = doc.status === "indexed"
                          const docChecked =
                            isIndexed &&
                            kbSelected &&
                            (explicitForKb.length === 0 || explicitForKb.includes(doc.id))
                          return (
                            <button
                              key={doc.id}
                              type="button"
                              disabled={!isIndexed}
                              onClick={() => toggleDoc(kb.id, doc.id)}
                              aria-pressed={docChecked}
                              className={cn(
                                "flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors",
                                isIndexed
                                  ? "hover:bg-[#f8fafc]"
                                  : "cursor-not-allowed opacity-60",
                              )}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <FileText
                                  className={cn(
                                    "size-3.5 shrink-0",
                                    docChecked ? "text-[#2563eb]" : "text-[#94a3b8]",
                                  )}
                                />
                                <div className="min-w-0">
                                  <p className="truncate text-[12px] font-medium text-[#1e293b]">
                                    {doc.title}
                                  </p>
                                  <p className="text-[10.5px] text-[#64748b]">
                                    {doc.source_type.toUpperCase()} ·{" "}
                                    {isIndexed
                                      ? `${doc.chunk_count} chunks`
                                      : doc.status}
                                  </p>
                                </div>
                              </div>
                              {isIndexed ? (
                                <span
                                  className={cn(
                                    "flex size-4 shrink-0 items-center justify-center rounded border",
                                    docChecked
                                      ? "border-[#2563eb] bg-[#2563eb] text-white"
                                      : "border-[#cbd5e1] bg-white text-transparent",
                                  )}
                                >
                                  <Check className="size-2.5" />
                                </span>
                              ) : (
                                <span className="rounded-full bg-[#fef3c7] px-1.5 py-0.5 text-[10px] font-medium text-[#b45309]">
                                  {doc.status}
                                </span>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })
            ) : (
              <p className="rounded-lg border border-dashed border-[#cbd5e1] p-4 text-center text-[12.5px] text-[#94a3b8]">
                No knowledge bases found. Create &amp; index documents in the Knowledge Base page first.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              <label className="mb-1 block text-[12px] font-medium text-[#475569]">
                Top-K Chunks ({draft.topK})
              </label>
              <input
                type="range"
                min={2}
                max={8}
                step={1}
                value={draft.topK}
                onChange={(e) => onChange({ topK: Number(e.target.value) })}
                className="w-full accent-[#2563eb]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium text-[#475569]">
                Min Score ({draft.minScore.toFixed(2)})
              </label>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={draft.minScore}
                onChange={(e) => onChange({ minScore: Number(e.target.value) })}
                className="w-full accent-[#2563eb]"
              />
            </div>
          </div>
        </>
      )}

      {selectedNode === "tools" && (
        <>
          <div className="flex items-start justify-between gap-2">
            <SectionTitle
              title="Connected Tools"
              subtitle="Actions the agent can call during live conversations."
            />
            <button
              type="button"
              onClick={onOpenAddTool}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#2563eb] px-2.5 text-[12px] font-medium text-white hover:bg-[#1d4ed8]"
            >
              <Plus className="size-3.5" />
              Add
            </button>
          </div>

          {draft.toolIds.length > 0 ? (
            <div className="space-y-2">
              {draft.toolIds.map((id) => {
                const tool = ENTERPRISE_TOOLS.find((t) => t.id === id)
                return (
                  <div
                    key={id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-[#fafbfc] p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-[#0f172a]">
                        {tool?.name ?? id}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#64748b]">
                        {tool?.description ?? "Custom tool action"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeTool(id)}
                      aria-label={`Remove ${tool?.name ?? id}`}
                      className="rounded-md p-1 text-[#94a3b8] hover:bg-[#fee2e2] hover:text-[#dc2626]"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#cbd5e1] p-6 text-center">
              <p className="text-[12.5px] text-[#64748b]">No tools attached yet.</p>
              <button
                type="button"
                onClick={onOpenAddTool}
                className="mt-2 text-[12.5px] font-medium text-[#2563eb] hover:underline"
              >
                + Attach your first tool
              </button>
            </div>
          )}
        </>
      )}

      {selectedNode === "guardrails" && (
        <>
          <SectionTitle
            title="Enterprise Guardrails"
            subtitle="Enforce PII redaction, blocked topics, and handoff limits."
          />

          <div className="flex items-center justify-between rounded-xl border border-[#e8ebf1] bg-[#fafbfc] px-3.5 py-3">
            <div>
              <p className="text-[12.5px] font-medium text-[#0f172a]">PII Redaction</p>
              <p className="text-[11.5px] text-[#64748b]">
                Mask credit cards, SSNs, and secrets in logs
              </p>
            </div>
            <Switch
              checked={draft.piiRedaction}
              onCheckedChange={(checked) => onChange({ piiRedaction: checked })}
              aria-label="Toggle PII redaction"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
              Blocked Topics
            </label>
            <div className="flex flex-wrap gap-1.5">
              {draft.blockedTopics.map((topic) => (
                <span
                  key={topic}
                  className="inline-flex items-center gap-1 rounded-full border border-[#fecaca] bg-[#fef2f2] px-2.5 py-0.5 text-[11.5px] font-medium text-[#b91c1c]"
                >
                  {topic}
                  <button
                    type="button"
                    onClick={() => removeBlockedTopic(topic)}
                    aria-label={`Remove ${topic}`}
                    className="hover:text-[#7f1d1d]"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
            </div>
            <form onSubmit={addBlockedTopic} className="mt-2.5 flex gap-2">
              <input
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
                placeholder="Add topic (e.g., legal_advice)"
                className="h-9 min-w-0 flex-1 rounded-lg border border-[#e2e8f0] px-3 text-[12.5px] outline-none focus:border-[#2563eb]"
              />
              <button
                type="submit"
                disabled={!newTopic.trim()}
                className="h-9 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[12.5px] font-medium text-[#334155] hover:bg-[#f8fafc] disabled:opacity-50"
              >
                Add
              </button>
            </form>
          </div>

          <div>
            <label className="mb-1 flex justify-between text-[12px] font-medium text-[#475569]">
              <span>Max Handoff Retries</span>
              <span className="font-mono text-[#0f172a]">{draft.maxHandoffs}</span>
            </label>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={draft.maxHandoffs}
              onChange={(e) => onChange({ maxHandoffs: Number(e.target.value) })}
              className="w-full accent-[#2563eb]"
            />
          </div>
        </>
      )}

      {selectedNode === "handoff" && (
        <>
          <SectionTitle
            title={mode === "voice" ? "Call Transfer & Escalation" : "Human Handoff"}
            subtitle="Route complex requests to your human support team."
          />

          <div className="flex items-center justify-between rounded-xl border border-[#e8ebf1] bg-[#fafbfc] px-3.5 py-3">
            <div>
              <p className="text-[12.5px] font-medium text-[#0f172a]">
                {mode === "voice" ? "Enable warm transfer" : "Enable human escalation"}
              </p>
              <p className="text-[11.5px] text-[#64748b]">
                Trigger on low confidence or keywords
              </p>
            </div>
            <Switch
              checked={draft.escalationEnabled}
              onCheckedChange={(checked) => onChange({ escalationEnabled: checked })}
              aria-label="Toggle human escalation"
            />
          </div>

          {draft.escalationEnabled && (
            <>
              {mode === "voice" && (
                <div>
                  <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                    Transfer Phone Number
                  </label>
                  <input
                    value={draft.transferNumber}
                    onChange={(e) => onChange({ transferNumber: e.target.value })}
                    placeholder="+1-800-555-0199"
                    className="h-9.5 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb]"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 flex justify-between text-[12px] font-medium text-[#475569]">
                  <span>Confidence Threshold</span>
                  <span className="font-mono text-[#0f172a]">
                    {Math.round(draft.confidenceThreshold * 100)}%
                  </span>
                </label>
                <input
                  type="range"
                  min={0.4}
                  max={0.9}
                  step={0.05}
                  value={draft.confidenceThreshold}
                  onChange={(e) => onChange({ confidenceThreshold: Number(e.target.value) })}
                  className="w-full accent-[#2563eb]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                  Escalation Keywords (comma-separated)
                </label>
                <input
                  value={draft.keywordsText}
                  onChange={(e) => onChange({ keywordsText: e.target.value })}
                  placeholder="refund, manager, urgent, cancel"
                  className="h-9.5 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb]"
                />
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}

function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="border-b border-[#f1f5f9] pb-3">
      <h3 className="text-[14px] font-semibold text-[#0f172a]">{title}</h3>
      <p className="mt-0.5 text-[12px] text-[#64748b]">{subtitle}</p>
    </div>
  )
}

/* ---------------------------- Add Tool Dialog ----------------------------- */

export function AddToolDialog({
  open,
  onOpenChange,
  selectedToolIds,
  onToggleTool,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedToolIds: string[]
  onToggleTool: (toolId: string) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Add Tools to Agent"
        description="Attach enterprise actions so your agent can look up data or trigger workflows."
        className="max-w-lg"
      >
        <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1">
          {ENTERPRISE_TOOLS.map((tool) => {
            const attached = selectedToolIds.includes(tool.id)
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onToggleTool(tool.id)}
                className={cn(
                  "flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors",
                  attached
                    ? "border-[#2563eb] bg-[#eff6ff]"
                    : "border-[#e2e8f0] bg-white hover:bg-[#f8fafc]",
                )}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-semibold text-[#0f172a]">{tool.name}</span>
                    <span className="rounded-full bg-[#f1f5f9] px-2 py-0.5 text-[10.5px] font-medium text-[#475569]">
                      {tool.category}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-[#64748b]">{tool.description}</p>
                </div>
                <span
                  className={cn(
                    "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border",
                    attached
                      ? "border-[#2563eb] bg-[#2563eb] text-white"
                      : "border-[#cbd5e1] bg-white text-transparent",
                  )}
                >
                  <Check className="size-3.5" />
                </span>
              </button>
            )
          })}
        </div>

        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="inline-flex h-9 items-center rounded-lg bg-[#0f172a] px-4 text-[13px] font-medium text-white hover:bg-[#1e293b]"
          >
            Done
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

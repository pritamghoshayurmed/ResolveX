import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import {
  Bot,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  Link2,
  MessageSquare,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react"
import { motion } from "framer-motion"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown"
import { useSupportData } from "@/hooks/use-support-data"
import { errorMessage } from "@/lib/api"
import {
  chatWithKnowledge,
  createDocument,
  createKnowledgeBase,
  deleteDocument,
  indexDocument,
  listDocuments,
  listKnowledgeBases,
  searchKnowledge,
  uploadDocumentFile,
} from "@/lib/support-api"
import type {
  KnowledgeBase as SupportKnowledgeBase,
  KnowledgeChatTurn,
  KnowledgeDocument,
  KnowledgeSearchHit,
} from "@/lib/support-types"
import { cn } from "@/lib/utils"

/* ---------------------------------- types ---------------------------------- */

type DocTypeFilter = "all" | "files" | "faq"
type AddSourceMode = "file" | "text" | "faq"

interface KbRowItem {
  id: string
  kbId: string
  kbName: string
  title: string
  typeLabel: "PDF" | "Word" | "Excel" | "Text" | "FAQ"
  sourceType: KnowledgeDocument["source_type"]
  sourceUri: string | null
  status: "Indexed" | "Processing" | "Failed"
  chunks: number
  sizeKb: number
  updatedAt: string
  error: string | null
}

interface RagChatMessage {
  id: string
  role: "user" | "assistant"
  content: string
  model?: string
  hits?: KnowledgeSearchHit[]
  error?: boolean
}

/* --------------------------------- helpers --------------------------------- */

const ACCEPTED_FILE_TYPES = ".pdf,.docx,.xls,.xlsx,.txt"

const typeMeta: Record<
  KbRowItem["typeLabel"],
  { pill: string; iconBg: string; Icon: typeof FileText }
> = {
  PDF: {
    pill: "bg-[#fef2f2] text-[#b91c1c]",
    iconBg: "bg-[#fef2f2] text-[#dc2626]",
    Icon: FileText,
  },
  Word: {
    pill: "bg-[#eff6ff] text-[#1d4ed8]",
    iconBg: "bg-[#eff6ff] text-[#2563eb]",
    Icon: FileText,
  },
  Excel: {
    pill: "bg-[#ecfdf5] text-[#047857]",
    iconBg: "bg-[#ecfdf5] text-[#059669]",
    Icon: FileSpreadsheet,
  },
  Text: {
    pill: "bg-[#f1f5f9] text-[#334155]",
    iconBg: "bg-[#f1f5f9] text-[#475569]",
    Icon: FileText,
  },
  FAQ: {
    pill: "bg-[#faf5ff] text-[#7c3aed]",
    iconBg: "bg-[#faf5ff] text-[#7c3aed]",
    Icon: HelpCircle,
  },
}

const statusMeta: Record<KbRowItem["status"], { dot: string; pill: string }> = {
  Indexed: { dot: "bg-[#10b981]", pill: "bg-[#ecfdf5] text-[#047857]" },
  Processing: { dot: "bg-[#f59e0b]", pill: "bg-[#fffbeb] text-[#b45309]" },
  Failed: { dot: "bg-[#ef4444]", pill: "bg-[#fef2f2] text-[#b91c1c]" },
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value))
}

function resolveTypeLabel(sourceType: string): KbRowItem["typeLabel"] {
  switch (sourceType.toLowerCase()) {
    case "pdf":
      return "PDF"
    case "docx":
      return "Word"
    case "excel":
    case "xls":
    case "xlsx":
      return "Excel"
    case "faq":
      return "FAQ"
    default:
      return "Text"
  }
}

function toRowItem(doc: KnowledgeDocument, kb: SupportKnowledgeBase): KbRowItem {
  const status: KbRowItem["status"] =
    doc.status === "failed"
      ? "Failed"
      : doc.status === "indexed"
        ? "Indexed"
        : "Processing"

  return {
    id: doc.id,
    kbId: kb.id,
    kbName: kb.name,
    title: doc.title,
    typeLabel: resolveTypeLabel(doc.source_type),
    sourceType: doc.source_type,
    sourceUri: doc.source_uri,
    status,
    chunks: doc.chunk_count,
    sizeKb: Math.max(1, Math.round((doc.size_bytes ?? 0) / 1024)),
    updatedAt: formatDate(doc.indexed_at ?? doc.created_at),
    error: doc.error,
  }
}

/* ----------------------------------- page ---------------------------------- */

export function KnowledgeBase() {
  const [typeFilter, setTypeFilter] = useState<DocTypeFilter>("all")
  const [kbFilter, setKbFilter] = useState<string>("all")
  const [query, setQuery] = useState("")

  // Add content dialog
  const [addOpen, setAddOpen] = useState(false)
  const [addSourceMode, setAddSourceMode] = useState<AddSourceMode>("file")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [addTitle, setAddTitle] = useState("")
  const [addContent, setAddContent] = useState("")
  const [addKbId, setAddKbId] = useState("")
  const [newCollectionName, setNewCollectionName] = useState("")
  const [creatingCollection, setCreatingCollection] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState("")
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Test retrieval dialog
  const [testOpen, setTestOpen] = useState(false)
  const [testQuery, setTestQuery] = useState("")
  const [testing, setTesting] = useState(false)
  const [testError, setTestError] = useState("")
  const [testHits, setTestHits] = useState<KnowledgeSearchHit[]>([])

  // Test RAG chat dialog
  const [chatOpen, setChatOpen] = useState(false)
  const [chatKbScope, setChatKbScope] = useState<string>("all")
  const [chatInput, setChatInput] = useState("")
  const [chatSending, setChatSending] = useState(false)
  const [chatMessages, setChatMessages] = useState<RagChatMessage[]>([])
  const [expandedHitsId, setExpandedHitsId] = useState<string | null>(null)
  const chatScrollRef = useRef<HTMLDivElement | null>(null)

  // Document inspector, re-index & delete state
  const [selectedDoc, setSelectedDoc] = useState<KbRowItem | null>(null)
  const [reindexingId, setReindexingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState("")

  const knowledge = useSupportData("knowledge-base", async (signal) => {
    const kbs = await listKnowledgeBases(signal)
    const groups = await Promise.all(
      kbs.map(async (kb) => ({ kb, documents: await listDocuments(kb.id, signal) })),
    )
    return {
      kbs,
      items: groups.flatMap(({ kb, documents }) =>
        documents.map((doc) => toRowItem(doc, kb)),
      ),
    }
  })

  const kbs = knowledge.data?.kbs ?? []
  const items = knowledge.data?.items ?? []

  // Poll automatically while background ingestion is in flight.
  const hasProcessing = useMemo(
    () => items.some((item) => item.status === "Processing"),
    [items],
  )
  useEffect(() => {
    if (!hasProcessing) return
    const timer = window.setInterval(() => {
      knowledge.reload()
    }, 2500)
    return () => window.clearInterval(timer)
  }, [hasProcessing, knowledge.reload])

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight
    }
  }, [chatMessages, chatSending])

  const totalChunks = useMemo(
    () => items.reduce((sum, item) => sum + item.chunks, 0),
    [items],
  )
  const indexedCount = useMemo(
    () => items.filter((item) => item.status === "Indexed").length,
    [items],
  )
  const indexRate = items.length === 0 ? 100 : Math.round((indexedCount / items.length) * 100)

  const typeCounts = useMemo(
    () => ({
      all: items.length,
      files: items.filter((i) => i.typeLabel !== "FAQ").length,
      faq: items.filter((i) => i.typeLabel === "FAQ").length,
    }),
    [items],
  )

  const filteredRows = useMemo(() => {
    let list = items
    if (kbFilter !== "all") {
      list = list.filter((i) => i.kbId === kbFilter)
    }
    if (typeFilter === "files") list = list.filter((i) => i.typeLabel !== "FAQ")
    if (typeFilter === "faq") list = list.filter((i) => i.typeLabel === "FAQ")

    const q = query.trim().toLowerCase()
    if (q) {
      list = list.filter((i) =>
        `${i.title} ${i.kbName} ${i.typeLabel} ${i.sourceUri ?? ""}`.toLowerCase().includes(q),
      )
    }
    return list
  }, [items, kbFilter, typeFilter, query])

  const resetAddForm = () => {
    setSelectedFile(null)
    setAddTitle("")
    setAddContent("")
    setNewCollectionName("")
    setCreatingCollection(false)
    setFormError("")
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const submitContent = async (event: FormEvent) => {
    event.preventDefault()
    if (addSourceMode === "file" && !selectedFile) {
      setFormError("Please select a .pdf, .docx, .xls, .xlsx, or .txt file.")
      return
    }
    if (addSourceMode !== "file" && (!addTitle.trim() || !addContent.trim())) {
      setFormError("Please enter both a title and content.")
      return
    }

    setSaving(true)
    setFormError("")
    try {
      let kbId = addKbId || kbs[0]?.id
      if (creatingCollection && newCollectionName.trim()) {
        const kb = await createKnowledgeBase({ name: newCollectionName.trim() })
        kbId = kb.id
      } else if (!kbId) {
        const kb = await createKnowledgeBase({ name: "Company knowledge" })
        kbId = kb.id
      }

      if (addSourceMode === "file" && selectedFile) {
        await uploadDocumentFile(kbId, selectedFile, {
          title: addTitle.trim() || selectedFile.name,
        })
      } else {
        await createDocument(kbId, {
          title: addTitle.trim(),
          content: addContent.trim(),
          source_type: addSourceMode === "faq" ? "faq" : "text",
        })
      }

      setAddOpen(false)
      resetAddForm()
      knowledge.reload()
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const handleReindex = async (item: KbRowItem) => {
    setReindexingId(item.id)
    setActionError("")
    try {
      await indexDocument(item.id)
      knowledge.reload()
      if (selectedDoc?.id === item.id) {
        setSelectedDoc({ ...item, status: "Processing" })
      }
    } catch (error) {
      setActionError(errorMessage(error))
    } finally {
      setReindexingId(null)
    }
  }

  const handleDelete = async (item: KbRowItem) => {
    setDeletingId(item.id)
    setActionError("")
    try {
      await deleteDocument(item.id)
      if (selectedDoc?.id === item.id) {
        setSelectedDoc(null)
      }
      knowledge.reload()
    } catch (error) {
      setActionError(errorMessage(error))
    } finally {
      setDeletingId(null)
    }
  }

  const runSearch = async (event: FormEvent) => {
    event.preventDefault()
    if (!testQuery.trim() || kbs.length === 0) return
    setTesting(true)
    setTestError("")
    setTestHits([])
    try {
      setTestHits(
        await searchKnowledge(kbs[0].id, {
          query: testQuery.trim(),
          kb_ids: kbs.map((kb) => kb.id),
          top_k: 5,
        }),
      )
    } catch (error) {
      setTestError(errorMessage(error))
    } finally {
      setTesting(false)
    }
  }

  const sendRagChat = async (event?: FormEvent) => {
    event?.preventDefault()
    const trimmed = chatInput.trim()
    if (!trimmed || chatSending || kbs.length === 0) return

    const targetKbIds =
      chatKbScope === "all" ? kbs.map((kb) => kb.id) : [chatKbScope]
    const anchorKbId = targetKbIds[0]

    const history: KnowledgeChatTurn[] = chatMessages
      .filter((m) => !m.error)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }))

    const userMsg: RagChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed,
    }
    setChatMessages((prev) => [...prev, userMsg])
    setChatInput("")
    setChatSending(true)

    try {
      const response = await chatWithKnowledge(anchorKbId, {
        query: trimmed,
        kb_ids: targetKbIds,
        history,
        top_k: 5,
        min_score: 0.2,
      })
      const assistantMsg: RagChatMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: response.answer,
        model: response.model,
        hits: response.hits,
      }
      setChatMessages((prev) => [...prev, assistantMsg])
    } catch (error) {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: errorMessage(error),
          error: true,
        },
      ])
    } finally {
      setChatSending(false)
    }
  }

  const typeTabs: { key: DocTypeFilter; label: string; count: number }[] = [
    { key: "all", label: "All", count: typeCounts.all },
    { key: "files", label: "Documents", count: typeCounts.files },
    { key: "faq", label: "FAQs", count: typeCounts.faq },
  ]

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6">
      {/* Page Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 pb-6">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0f172a]">
            Knowledge Base
          </h1>
          <p className="mt-1 text-[13.5px] text-[#64748b]">
            Upload company PDF, Word, Excel, or text files to index into Amazon S3 Vectors and
            test RAG answers live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Test RAG Chat Window */}
          <Dialog open={chatOpen} onOpenChange={setChatOpen}>
            <DialogTrigger asChild>
              <button
                type="button"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#bfdbfe] bg-[#eff6ff] px-3.5 text-[13px] font-medium text-[#1d4ed8] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:bg-[#dbeafe]"
              >
                <MessageSquare className="size-3.5" />
                Test RAG Chat
              </button>
            </DialogTrigger>
            <DialogContent
              title="RAG Test Chat"
              description="Ask questions grounded in your S3 Vectors chunks via OpenRouter."
              className="max-w-2xl"
            >
              <div className="flex flex-col gap-3">
                {/* Collection selector + reset */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-medium text-[#64748b]">Scope:</span>
                    <select
                      value={chatKbScope}
                      onChange={(e) => setChatKbScope(e.target.value)}
                      disabled={kbs.length === 0}
                      className="h-8 rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-[12.5px] text-[#0f172a] outline-none focus:border-[#2563eb]"
                    >
                      <option value="all">All collections ({kbs.length})</option>
                      {kbs.map((kb) => (
                        <option key={kb.id} value={kb.id}>
                          {kb.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {chatMessages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setChatMessages([])
                        setExpandedHitsId(null)
                      }}
                      className="text-[12px] font-medium text-[#64748b] hover:text-[#0f172a]"
                    >
                      Clear chat
                    </button>
                  )}
                </div>

                {/* Messages Area */}
                <div
                  ref={chatScrollRef}
                  className="h-[340px] space-y-3 overflow-y-auto rounded-xl border border-[#e8ebf1] bg-[#fafbfc] p-3.5"
                >
                  {chatMessages.length === 0 && (
                    <div className="flex h-full flex-col items-center justify-center text-center">
                      <div className="flex size-10 items-center justify-center rounded-full bg-[#eff6ff] text-[#2563eb]">
                        <Bot className="size-5" />
                      </div>
                      <p className="mt-2.5 text-[13.5px] font-medium text-[#0f172a]">
                        Test your Knowledge Base
                      </p>
                      <p className="mt-1 max-w-sm text-[12.5px] text-[#64748b]">
                        {indexedCount === 0
                          ? "Upload and index at least one document before chatting."
                          : "Ask a question to verify retrieval quality and LLM grounding."}
                      </p>
                    </div>
                  )}

                  {chatMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={cn(
                        "flex gap-2.5",
                        msg.role === "user" ? "justify-end" : "justify-start",
                      )}
                    >
                      {msg.role === "assistant" && (
                        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-[#0f172a] text-white">
                          <Bot className="size-3.5" />
                        </span>
                      )}

                      <div
                        className={cn(
                          "max-w-[82%] rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed",
                          msg.role === "user"
                            ? "bg-[#2563eb] text-white"
                            : msg.error
                              ? "border border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
                              : "border border-[#e2e8f0] bg-white text-[#0f172a] shadow-[0_1px_2px_rgba(15,23,42,0.03)]",
                        )}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>

                        {msg.role === "assistant" && !msg.error && (
                          <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-[#f1f5f9] pt-2 text-[11px] text-[#64748b]">
                            {msg.model && (
                              <span className="rounded bg-[#f1f5f9] px-1.5 py-0.5 font-mono">
                                {msg.model}
                              </span>
                            )}
                            {msg.hits && msg.hits.length > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedHitsId(expandedHitsId === msg.id ? null : msg.id)
                                }
                                className="font-medium text-[#2563eb] hover:underline"
                              >
                                {expandedHitsId === msg.id
                                  ? "Hide sources"
                                  : `View ${msg.hits.length} retrieved source${msg.hits.length === 1 ? "" : "s"}`}
                              </button>
                            )}
                          </div>
                        )}

                        {expandedHitsId === msg.id && msg.hits && msg.hits.length > 0 && (
                          <div className="mt-2 space-y-2 border-t border-[#f1f5f9] pt-2">
                            {msg.hits.map((hit, idx) => (
                              <div
                                key={`${hit.document_id ?? "hit"}-${idx}`}
                                className="rounded-lg border border-[#e8ebf1] bg-[#fafbfc] p-2.5 text-[11.5px]"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate font-semibold text-[#0f172a]">
                                    [{idx + 1}] {hit.title ?? "Document"}
                                  </span>
                                  {hit.score !== null && (
                                    <span className="shrink-0 rounded-full bg-[#ecfdf5] px-2 py-0.5 text-[10.5px] font-medium text-[#047857] tabular-nums">
                                      {Math.round(hit.score * 100)}%
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 line-clamp-3 text-[#475569]">{hit.text}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {msg.role === "user" && (
                        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-[#e2e8f0] text-[#334155]">
                          <User className="size-3.5" />
                        </span>
                      )}
                    </div>
                  ))}

                  {chatSending && (
                    <div className="flex items-center gap-2.5 text-[12.5px] text-[#64748b]">
                      <span className="flex size-7 items-center justify-center rounded-full bg-[#0f172a] text-white">
                        <Bot className="size-3.5" />
                      </span>
                      <span>Searching S3 Vectors & generating response...</span>
                    </div>
                  )}
                </div>

                {/* Composer */}
                <form onSubmit={sendRagChat} className="flex gap-2">
                  <input
                    value={chatInput}
                    onChange={(event) => setChatInput(event.target.value)}
                    placeholder={
                      kbs.length === 0
                        ? "Upload a document first..."
                        : "Ask a question about your uploaded files..."
                    }
                    disabled={chatSending || kbs.length === 0}
                    aria-label="RAG chat prompt"
                    className="h-10 min-w-0 flex-1 rounded-lg border border-[#e2e8f0] px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15 disabled:bg-[#f8fafc]"
                  />
                  <button
                    type="submit"
                    disabled={chatSending || kbs.length === 0 || !chatInput.trim()}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[#0f172a] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#1e293b] disabled:opacity-50"
                  >
                    <Send className="size-3.5" />
                    Send
                  </button>
                </form>
              </div>
            </DialogContent>
          </Dialog>

          {/* Test Retrieval Dialog */}
          <Dialog open={testOpen} onOpenChange={setTestOpen}>
            <DialogTrigger asChild>
              <button
                type="button"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-3.5 text-[13px] font-medium text-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:bg-[#f8fafc] hover:text-[#0f172a]"
              >
                <Sparkles className="size-3.5 text-[#2563eb]" />
                Test Retrieval
              </button>
            </DialogTrigger>
            <DialogContent
              title="Test Knowledge Retrieval"
              description="Run a semantic query against the exact S3 Vectors chunks your AI agents read."
              className="max-w-lg"
            >
              <form onSubmit={runSearch} className="space-y-4">
                <div className="flex gap-2">
                  <input
                    value={testQuery}
                    onChange={(event) => setTestQuery(event.target.value)}
                    placeholder="Ask a customer question..."
                    aria-label="Test query"
                    className="h-10 min-w-0 flex-1 rounded-lg border border-[#e2e8f0] px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                  />
                  <button
                    type="submit"
                    disabled={testing || kbs.length === 0 || !testQuery.trim()}
                    className="h-10 shrink-0 rounded-lg bg-[#0f172a] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#1e293b] disabled:opacity-50"
                  >
                    {testing ? "Searching..." : "Search"}
                  </button>
                </div>

                {kbs.length === 0 && (
                  <p className="text-[12.5px] text-[#b45309]">
                    Add at least one document before testing retrieval.
                  </p>
                )}
                {testError && <p className="text-[12.5px] text-[#dc2626]">{testError}</p>}

                <div className="max-h-72 space-y-2.5 overflow-y-auto">
                  {testHits.map((hit, index) => (
                    <article
                      key={`${hit.document_id}-${index}`}
                      className="rounded-xl border border-[#e8ebf1] bg-[#fafbfc] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13px] font-semibold text-[#0f172a]">
                          {hit.title ?? "Knowledge result"}
                        </p>
                        {hit.score !== null && (
                          <span className="shrink-0 rounded-full bg-[#ecfdf5] px-2 py-0.5 text-[11px] font-medium text-[#047857] tabular-nums">
                            {Math.round(hit.score * 100)}% match
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 line-clamp-3 text-[12.5px] leading-relaxed text-[#475569]">
                        {hit.text}
                      </p>
                    </article>
                  ))}
                  {!testing && testHits.length === 0 && testQuery && !testError && (
                    <p className="py-6 text-center text-[13px] text-[#94a3b8]">
                      No matching chunks found for that query.
                    </p>
                  )}
                </div>
              </form>
            </DialogContent>
          </Dialog>

          {/* Add Content Dialog */}
          <Dialog
            open={addOpen}
            onOpenChange={(open) => {
              setAddOpen(open)
              if (!open) resetAddForm()
            }}
          >
            <DialogTrigger asChild>
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[13px] font-medium text-white shadow-[0_1px_2px_rgba(37,99,235,0.25)] transition-colors hover:bg-[#1d4ed8]"
              >
                <Plus className="size-4" strokeWidth={2.2} />
                Add Content
              </button>
            </DialogTrigger>
            <DialogContent
              title="Add Knowledge Content"
              description="Upload a file (.pdf, .docx, .xls, .xlsx, .txt) or paste text/FAQ to index."
              className="max-w-lg"
            >
              <form onSubmit={submitContent} className="space-y-4">
                {/* Source mode selector */}
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Content type">
                  {(
                    [
                      { key: "file", label: "Upload File", Icon: Upload },
                      { key: "text", label: "Paste Text", Icon: FileText },
                      { key: "faq", label: "FAQ", Icon: HelpCircle },
                    ] as const
                  ).map(({ key, label, Icon }) => {
                    const active = addSourceMode === key
                    return (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setAddSourceMode(key)
                          setFormError("")
                        }}
                        className={cn(
                          "flex items-center justify-center gap-1.5 rounded-lg border py-2 text-[12.5px] font-medium transition-colors",
                          active
                            ? "border-[#2563eb] bg-[#eff6ff] text-[#1d4ed8]"
                            : "border-[#e2e8f0] bg-white text-[#475569] hover:bg-[#f8fafc]",
                        )}
                      >
                        <Icon className="size-3.5" />
                        {label}
                      </button>
                    )
                  })}
                </div>

                {/* Collection selector / inline creator */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="block text-[12px] font-medium text-[#475569]">
                      Collection
                    </label>
                    <button
                      type="button"
                      onClick={() => setCreatingCollection((v) => !v)}
                      className="text-[11.5px] font-medium text-[#2563eb] hover:underline"
                    >
                      {creatingCollection ? "Choose existing" : "+ New collection"}
                    </button>
                  </div>

                  {creatingCollection || kbs.length === 0 ? (
                    <input
                      value={newCollectionName}
                      onChange={(e) => setNewCollectionName(e.target.value)}
                      placeholder="e.g., Company knowledge"
                      className="h-10 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                    />
                  ) : (
                    <select
                      value={addKbId || kbs[0].id}
                      onChange={(event) => setAddKbId(event.target.value)}
                      className="h-10 w-full rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb]"
                    >
                      {kbs.map((kb) => (
                        <option key={kb.id} value={kb.id}>
                          {kb.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {addSourceMode === "file" ? (
                  <>
                    <div>
                      <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                        Document file
                      </label>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={ACCEPTED_FILE_TYPES}
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null
                          setSelectedFile(file)
                          if (file && !addTitle.trim()) {
                            setAddTitle(file.name)
                          }
                        }}
                        className="sr-only"
                        id="kb-file-upload"
                      />
                      <label
                        htmlFor="kb-file-upload"
                        className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#cbd5e1] bg-[#fafbfc] px-4 py-6 text-center transition-colors hover:border-[#2563eb] hover:bg-[#eff6ff]/40"
                      >
                        <Upload className="size-5 text-[#2563eb]" />
                        {selectedFile ? (
                          <>
                            <p className="mt-2 text-[13px] font-semibold text-[#0f172a]">
                              {selectedFile.name}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-[#64748b]">
                              {Math.max(1, Math.round(selectedFile.size / 1024))} KB · Click to
                              replace
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="mt-2 text-[13px] font-medium text-[#0f172a]">
                              Click to choose a file
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-[#64748b]">
                              Supports PDF, DOCX, XLS, XLSX, and TXT
                            </p>
                          </>
                        )}
                      </label>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                        Display Title (optional)
                      </label>
                      <input
                        value={addTitle}
                        onChange={(event) => setAddTitle(event.target.value)}
                        placeholder="Defaults to the uploaded filename"
                        className="h-10 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                        Title
                      </label>
                      <input
                        value={addTitle}
                        onChange={(event) => setAddTitle(event.target.value)}
                        placeholder={
                          addSourceMode === "faq"
                            ? "e.g., How do I reset my workspace API key?"
                            : "e.g., Warranty & Replacement Policy"
                        }
                        className="h-10 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                        Content
                      </label>
                      <textarea
                        value={addContent}
                        onChange={(event) => setAddContent(event.target.value)}
                        placeholder="Paste the content your AI agents should reference..."
                        rows={6}
                        className="w-full rounded-lg border border-[#e2e8f0] p-3 text-[13px] text-[#0f172a] outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                      />
                    </div>
                  </>
                )}

                {formError && <p className="text-[12.5px] text-[#dc2626]">{formError}</p>}

                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 w-full rounded-lg bg-[#0f172a] text-[13px] font-medium text-white transition-colors hover:bg-[#1e293b] disabled:opacity-50"
                >
                  {saving ? "Uploading & indexing..." : "Upload and index"}
                </button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </header>

      {/* Compact 3-Stat Overview Strip */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        aria-label="Knowledge summary"
        className="mb-5 grid grid-cols-1 divide-y divide-[#e8ebf1] overflow-hidden rounded-[14px] border border-[#e8ebf1] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="px-5 py-4">
          <p className="text-[12px] font-medium text-[#64748b]">Total Documents</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-[24px] font-semibold tracking-[-0.02em] text-[#0f172a] tabular-nums">
              {items.length}
            </span>
            <span className="text-[12px] text-[#94a3b8]">
              across {kbs.length} {kbs.length === 1 ? "collection" : "collections"}
            </span>
          </div>
        </div>

        <div className="px-5 py-4">
          <p className="text-[12px] font-medium text-[#64748b]">Indexed Chunks</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-[24px] font-semibold tracking-[-0.02em] text-[#0f172a] tabular-nums">
              {totalChunks.toLocaleString()}
            </span>
            <span className="text-[12px] text-[#94a3b8]">ready for semantic search</span>
          </div>
        </div>

        <div className="px-5 py-4">
          <p className="text-[12px] font-medium text-[#64748b]">Index Health</p>
          <div className="mt-1.5 flex items-center gap-2.5">
            <span className="text-[24px] font-semibold tracking-[-0.02em] text-[#0f172a] tabular-nums">
              {indexRate}%
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ecfdf5] px-2.5 py-0.5 text-[11.5px] font-medium text-[#047857]">
              <CheckCircle2 className="size-3" />
              {indexedCount} of {items.length} indexed
            </span>
          </div>
        </div>
      </motion.section>

      {knowledge.error || actionError ? (
        <div className="mb-5 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13px] text-[#b91c1c]">
          {actionError || errorMessage(knowledge.error)}
        </div>
      ) : null}

      {/* Main Content Panel */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.05 }}
        className="overflow-hidden rounded-[14px] border border-[#e8ebf1] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
      >
        {/* Filter & Search Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8ebf1] bg-[#fafbfc] px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Type Tabs */}
            <div
              className="inline-flex flex-wrap items-center rounded-lg border border-[#e2e8f0] bg-[#f1f5f9] p-0.5"
              role="tablist"
              aria-label="Filter by content type"
            >
              {typeTabs.map((t) => {
                const active = typeFilter === t.key
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTypeFilter(t.key)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-all",
                      active
                        ? "bg-white text-[#0f172a] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                        : "text-[#64748b] hover:text-[#0f172a]",
                    )}
                  >
                    {t.label}
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold leading-none tabular-nums",
                        active ? "bg-[#f1f5f9] text-[#0f172a]" : "text-[#94a3b8]",
                      )}
                    >
                      {t.count}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Collection Filter */}
            {kbs.length > 1 && (
              <select
                value={kbFilter}
                onChange={(e) => setKbFilter(e.target.value)}
                aria-label="Filter by collection"
                className="h-8 rounded-lg border border-[#e2e8f0] bg-white px-2.5 text-[12px] font-medium text-[#334155] outline-none focus:border-[#2563eb]"
              >
                <option value="all">All collections ({kbs.length})</option>
                {kbs.map((kb) => (
                  <option key={kb.id} value={kb.id}>
                    {kb.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Search Input */}
          <div className="flex h-8.5 w-full items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-3 transition-colors focus-within:border-[#2563eb] focus-within:ring-2 focus-within:ring-[#2563eb]/12 sm:w-[240px]">
            <Search className="size-3.5 shrink-0 text-[#94a3b8]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search documents..."
              aria-label="Search knowledge base"
              className="w-full bg-transparent text-[12.5px] text-[#0f172a] outline-none placeholder:text-[#94a3b8]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="text-[#94a3b8] hover:text-[#475569]"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Clean Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#eef1f6] text-[11.5px] font-medium uppercase tracking-[0.04em] text-[#94a3b8]">
                <th className="py-3 pl-5 font-medium">Document</th>
                <th className="py-3 font-medium">Type</th>
                <th className="py-3 font-medium">Status</th>
                <th className="py-3 font-medium">Chunks</th>
                <th className="py-3 font-medium">Updated</th>
                <th className="py-3 pr-5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {filteredRows.map((item) => {
                const tMeta = typeMeta[item.typeLabel]
                const sMeta = statusMeta[item.status]
                const Icon = tMeta.Icon
                const isReindexing = reindexingId === item.id
                const isDeleting = deletingId === item.id

                return (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedDoc(item)}
                    className="group cursor-pointer text-[13px] transition-colors hover:bg-[#f8fafc]"
                  >
                    <td className="py-3.5 pl-5 pr-4">
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-[9px]",
                            tMeta.iconBg,
                          )}
                        >
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#0f172a] group-hover:text-[#2563eb]">
                            {item.title}
                          </p>
                          <p className="truncate text-[12px] text-[#64748b]">
                            {item.kbName} · {item.sizeKb} KB
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 pr-4">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-medium",
                          tMeta.pill,
                        )}
                      >
                        {item.typeLabel}
                      </span>
                    </td>

                    <td className="py-3.5 pr-4">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium",
                          sMeta.pill,
                        )}
                      >
                        <span className={cn("size-1.5 rounded-full", sMeta.dot)} />
                        {item.status}
                      </span>
                    </td>

                    <td className="py-3.5 pr-4 font-mono text-[12.5px] text-[#475569] tabular-nums">
                      {item.chunks}
                    </td>

                    <td className="py-3.5 pr-4 text-[12.5px] text-[#64748b]">{item.updatedAt}</td>

                    <td className="py-3.5 pr-5 text-right" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          aria-label={`Actions for ${item.title}`}
                          className="inline-flex size-8 items-center justify-center rounded-lg text-[#94a3b8] transition-colors hover:bg-[#eef2f7] hover:text-[#334155] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]/40"
                        >
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setSelectedDoc(item)}>
                            Inspect details
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={isReindexing || isDeleting}
                            onSelect={() => void handleReindex(item)}
                          >
                            {isReindexing ? "Re-indexing..." : "Re-index document"}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={isDeleting || isReindexing}
                            onSelect={() => void handleDelete(item)}
                            className="text-[#dc2626]"
                          >
                            {isDeleting ? "Deleting..." : "Delete document"}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                )
              })}

              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <p className="text-[13.5px] font-medium text-[#475569]">
                      {knowledge.loading
                        ? "Loading knowledge base..."
                        : items.length === 0
                          ? "No documents yet"
                          : "No documents match your filters"}
                    </p>
                    {!knowledge.loading && items.length === 0 && (
                      <p className="mt-1 text-[12.5px] text-[#94a3b8]">
                        Click “Add Content” to upload your first PDF, DOCX, Excel, or TXT file.
                      </p>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Clean Count Footer */}
        <div className="flex items-center justify-between border-t border-[#eef1f6] bg-[#fafbfc] px-5 py-3 text-[12px] text-[#64748b]">
          <span>
            Showing {filteredRows.length} of {items.length}{" "}
            {items.length === 1 ? "document" : "documents"}
          </span>
          {(typeFilter !== "all" || kbFilter !== "all" || query) && (
            <button
              type="button"
              onClick={() => {
                setTypeFilter("all")
                setKbFilter("all")
                setQuery("")
              }}
              className="font-medium text-[#2563eb] hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>
      </motion.section>

      {/* Document Inspector Dialog */}
      <Dialog open={selectedDoc !== null} onOpenChange={(open) => !open && setSelectedDoc(null)}>
        <DialogContent
          title={selectedDoc?.title ?? "Document details"}
          description={selectedDoc ? `${selectedDoc.kbName} · ${selectedDoc.typeLabel}` : undefined}
          className="max-w-md"
        >
          {selectedDoc && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#e8ebf1] bg-[#fafbfc] p-4 text-[12.5px]">
                <div>
                  <span className="block text-[#94a3b8]">Status</span>
                  <span className="mt-1 inline-flex items-center gap-1.5 font-medium text-[#0f172a]">
                    <span className={cn("size-1.5 rounded-full", statusMeta[selectedDoc.status].dot)} />
                    {selectedDoc.status}
                  </span>
                </div>
                <div>
                  <span className="block text-[#94a3b8]">Indexed Chunks</span>
                  <span className="mt-1 block font-mono font-semibold text-[#0f172a]">
                    {selectedDoc.chunks}
                  </span>
                </div>
                <div>
                  <span className="block text-[#94a3b8]">Size</span>
                  <span className="mt-1 block font-medium text-[#0f172a]">
                    {selectedDoc.sizeKb} KB
                  </span>
                </div>
                <div>
                  <span className="block text-[#94a3b8]">Last Indexed</span>
                  <span className="mt-1 block font-medium text-[#0f172a]">
                    {selectedDoc.updatedAt}
                  </span>
                </div>
              </div>

              {selectedDoc.sourceUri && (
                <div className="flex items-center gap-2 rounded-lg border border-[#e8ebf1] px-3 py-2 text-[12.5px] text-[#475569]">
                  <Link2 className="size-3.5 shrink-0 text-[#94a3b8]" />
                  <span className="truncate">{selectedDoc.sourceUri}</span>
                </div>
              )}

              {selectedDoc.error && (
                <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12.5px] text-[#b91c1c]">
                  {selectedDoc.error}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleDelete(selectedDoc)}
                  disabled={deletingId === selectedDoc.id}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 text-[13px] font-medium text-[#b91c1c] transition-colors hover:bg-[#fee2e2] disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" />
                  {deletingId === selectedDoc.id ? "Deleting..." : "Delete"}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleReindex(selectedDoc)}
                    disabled={reindexingId === selectedDoc.id}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3.5 text-[13px] font-medium text-[#0f172a] transition-colors hover:bg-[#f8fafc] disabled:opacity-50"
                  >
                    <RefreshCw
                      className={cn("size-3.5", reindexingId === selectedDoc.id && "animate-spin")}
                    />
                    {reindexingId === selectedDoc.id ? "Re-indexing..." : "Re-index"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDoc(null)}
                    className="inline-flex h-9 items-center rounded-lg bg-[#0f172a] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#1e293b]"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

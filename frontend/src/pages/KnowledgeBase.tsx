import { useMemo, useState } from "react"
import type { FormEvent } from "react"
import {
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Database,
  FileText,
  Globe,
  HelpCircle,
  Link2,
  ListFilter,
  MoreVertical,
  Plus,
  Search,
  Sparkles,
  Upload,
} from "lucide-react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
} from "recharts"
import { motion } from "framer-motion"
import { Panel } from "@/components/ui/panel"
import { SelectMenu } from "@/components/ui/select-menu"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown"
import { addKnowledgeActions, connectedSources, kbKpis, kbStatus, type KbItem } from "@/data/kbDetail"
import { useSupportData } from "@/hooks/use-support-data"
import { errorMessage } from "@/lib/api"
import {
  createDocument,
  createKnowledgeBase,
  indexDocument,
  listDocuments,
  listKnowledgeBases,
  searchKnowledge,
} from "@/lib/support-api"
import type { KnowledgeBase as SupportKnowledgeBase, KnowledgeDocument, KnowledgeSearchHit } from "@/lib/support-types"
import { cn } from "@/lib/utils"

/* ---------------------------------- helpers ---------------------------------- */

const typeTones: Record<KbItem["type"], string> = {
  Document: "bg-[#eff6ff] text-[#2563eb]",
  FAQ: "bg-[#faf5ff] text-[#7c3aed]",
  "Web Page": "bg-[#fff7ed] text-[#c2410c]",
  Database: "bg-[#ecfdf5] text-[#059669]",
  API: "bg-[#faf5ff] text-[#7c3aed]",
}

const statusTones: Record<KbItem["status"], string> = {
  Indexed: "bg-[#ecfdf5] text-[#059669]",
  Processing: "bg-[#fff7ed] text-[#c2410c]",
  Synced: "bg-[#eff6ff] text-[#2563eb]",
  Failed: "bg-[#fef2f2] text-[#dc2626]",
}

function KbIcon({ kind, className }: { kind: KbItem["icon"]; className?: string }) {
  switch (kind) {
    case "pdf":
      return (
        <span
          className={cn(
            "flex items-center justify-center rounded-[9px] bg-[#fef2f2] text-[8.5px] font-bold text-[#dc2626]",
            className ?? "size-9",
          )}
        >
          PDF
        </span>
      )
    case "file-blue":
      return (
        <span className={cn("flex items-center justify-center rounded-[9px] bg-[#eff6ff] text-[#2563eb]", className ?? "size-9")}>
          <FileText className="size-4" />
        </span>
      )
    case "file-orange":
      return (
        <span className={cn("flex items-center justify-center rounded-[9px] bg-[#fff7ed] text-[#ea580c]", className ?? "size-9")}>
          <HelpCircle className="size-4" />
        </span>
      )
    case "link-purple":
      return (
        <span className={cn("flex items-center justify-center rounded-[9px] bg-[#f3e8ff] text-[#7c3aed]", className ?? "size-9")}>
          <Link2 className="size-4" />
        </span>
      )
    case "notion":
      return (
        <span
          className={cn(
            "flex items-center justify-center rounded-[9px] bg-[#dcfce7] text-[14px] font-bold text-[#16a34a]",
            className ?? "size-9",
          )}
        >
          N
        </span>
      )
    case "db-green":
      return (
        <span className={cn("flex items-center justify-center rounded-[9px] bg-[#dcfce7] text-[#16a34a]", className ?? "size-9")}>
          <Database className="size-4" />
        </span>
      )
    case "globe-blue":
      return (
        <span className={cn("flex items-center justify-center rounded-[9px] bg-[#dbeafe] text-[#2563eb]", className ?? "size-9")}>
          <Globe className="size-4" />
        </span>
      )
  }
}

function motionDelay(index: number) {
  return { duration: 0.45, delay: index * 0.06, ease: [0.21, 0.5, 0.4, 1] as const }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(value),
  )
}

function documentType(document: KnowledgeDocument): KbItem["type"] {
  if (document.source_type === "faq") return "FAQ"
  if (document.source_type === "url") return "Web Page"
  return "Document"
}

function documentIcon(document: KnowledgeDocument): KbItem["icon"] {
  if (document.source_type === "faq") return "file-orange"
  if (document.source_type === "url") return "link-purple"
  return "file-blue"
}

function documentStatus(document: KnowledgeDocument): KbItem["status"] {
  if (document.status === "failed") return "Failed"
  if (document.status === "indexed") return "Indexed"
  return "Processing"
}

function toKbItem(document: KnowledgeDocument, kb: SupportKnowledgeBase): KbItem {
  return {
    id: document.id,
    name: document.title,
    subtitle: `${kb.name}${document.size_bytes ? ` - ${Math.max(1, Math.round(document.size_bytes / 1024))} KB` : ""}`,
    type: documentType(document),
    source: document.source_type === "url" ? "Website" : document.source_type === "faq" ? "Manual" : "Upload",
    status: documentStatus(document),
    updatedDate: formatDate(document.indexed_at ?? document.created_at),
    updatedBy: "Synced from API",
    chunks: document.chunk_count.toLocaleString(),
    icon: documentIcon(document),
  }
}

/* ------------------------------------ page ------------------------------------ */

type KbTab = "all" | "documents" | "faqs" | "web" | "notion" | "api"

export function KnowledgeBase() {
  const [tab, setTab] = useState<KbTab>("all")
  const [query, setQuery] = useState("")
  const [addOpen, setAddOpen] = useState(false)
  const [addTitle, setAddTitle] = useState("")
  const [addContent, setAddContent] = useState("")
  const [addKbId, setAddKbId] = useState("")
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState("")
  const [testOpen, setTestOpen] = useState(false)
  const [testQuery, setTestQuery] = useState("")
  const [testing, setTesting] = useState(false)
  const [testError, setTestError] = useState("")
  const [testHits, setTestHits] = useState<KnowledgeSearchHit[]>([])

  const knowledge = useSupportData("knowledge-base", async (signal) => {
    const kbs = await listKnowledgeBases(signal)
    const groups = await Promise.all(
      kbs.map(async (kb) => ({ kb, documents: await listDocuments(kb.id, signal) })),
    )
    return {
      kbs,
      items: groups.flatMap(({ kb, documents }) =>
        documents.map((document) => toKbItem(document, kb)),
      ),
    }
  })

  const kbs = knowledge.data?.kbs ?? []
  const items = knowledge.data?.items ?? []

  const rows = useMemo(() => {
    let list = items
    if (tab === "documents") list = list.filter((i) => i.type === "Document")
    if (tab === "faqs") list = list.filter((i) => i.type === "FAQ")
    if (tab === "web") list = list.filter((i) => i.type === "Web Page")
    if (tab === "notion") list = list.filter((i) => i.source === "Notion")
    if (tab === "api") list = list.filter((i) => i.type === "API")
    const q = query.trim().toLowerCase()
    if (q) list = list.filter((i) => `${i.name} ${i.subtitle}`.toLowerCase().includes(q))
    return list
  }, [items, tab, query])

  const count = (type: KbItem["type"]) => items.filter((item) => item.type === type).length

  const tabs: { key: KbTab; label: string; count: number }[] = [
    { key: "all", label: "All Content", count: items.length },
    { key: "documents", label: "Documents", count: count("Document") },
    { key: "faqs", label: "FAQs", count: count("FAQ") },
    { key: "web", label: "Web Pages", count: count("Web Page") },
    { key: "notion", label: "Notion", count: 0 },
    { key: "api", label: "API Sources", count: 0 },
  ]

  const kpiDisplay = (id: string) => {
    if (id === "docs") return String(items.length)
    if (id === "chunks") {
      return items
        .reduce((total, item) => total + Number(item.chunks.replace(/,/g, "") || 0), 0)
        .toLocaleString()
    }
    if (id === "faqs") return String(count("FAQ"))
    return String(count("Web Page"))
  }
  const kpis = kbKpis.map((kpi) => ({ ...kpi, display: kpiDisplay(kpi.id) }))

  const submitContent = async (event: FormEvent) => {
    event.preventDefault()
    if (!addTitle.trim() || !addContent.trim()) {
      setFormError("A title and content are required.")
      return
    }
    setSaving(true)
    setFormError("")
    try {
      let kbId = addKbId || kbs[0]?.id
      if (!kbId) {
        const kb = await createKnowledgeBase({ name: "Company knowledge" })
        kbId = kb.id
      }
      const document = await createDocument(kbId, {
        title: addTitle.trim(),
        content: addContent.trim(),
        source_type: "text",
      })
      try {
        await indexDocument(document.id)
      } catch (error) {
        setFormError(`Document saved, but indexing failed: ${errorMessage(error)}`)
        knowledge.reload()
        return
      }
      setAddOpen(false)
      setAddTitle("")
      setAddContent("")
      setAddKbId("")
      knowledge.reload()
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setSaving(false)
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

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0f172a]">Knowledge Base</h1>
          <p className="mt-0.5 text-[13px] text-[#6b7280]">
            Manage your company knowledge, FAQs and documents to help AI agents answer customer
            queries accurately.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Dialog open={testOpen} onOpenChange={setTestOpen}>
            <DialogTrigger asChild>
              <button className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e5e7eb] bg-white px-3 text-[12.5px] font-medium text-[#374151] transition-colors hover:bg-[#f9fafb]">
                <Sparkles className="size-3.5 text-[#2563eb]" />
                Test Knowledge
              </button>
            </DialogTrigger>
            <DialogContent
              title="Test Knowledge"
              description="Search the same indexed content your AI agents use."
              className="max-w-lg"
            >
              <form onSubmit={runSearch} className="space-y-3">
                <div className="flex gap-2">
                  <input
                    value={testQuery}
                    onChange={(event) => setTestQuery(event.target.value)}
                    placeholder="Ask a question..."
                    className="h-10 min-w-0 flex-1 rounded-lg border border-[#e2e8f0] px-3 text-[13px] outline-none focus:border-[#93b4f5] focus:ring-2 focus:ring-[#2563eb]/15"
                  />
                  <button
                    type="submit"
                    disabled={testing || kbs.length === 0 || !testQuery.trim()}
                    className="h-10 rounded-lg bg-[#0f172a] px-4 text-[13px] font-medium text-white disabled:opacity-50"
                  >
                    {testing ? "Searching..." : "Search"}
                  </button>
                </div>
                {kbs.length === 0 && (
                  <p className="text-[12.5px] text-[#c2410c]">Add a document before testing search.</p>
                )}
                {testError && <p className="text-[12.5px] text-[#dc2626]">{testError}</p>}
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {testHits.map((hit, index) => (
                    <article key={`${hit.document_id}-${index}`} className="rounded-lg border border-[#eef1f6] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[12.5px] font-semibold text-[#0f172a]">
                          {hit.title ?? "Knowledge result"}
                        </p>
                        {hit.score !== null && (
                          <span className="text-[11.5px] font-medium text-[#059669]">
                            {Math.round(hit.score * 100)}% match
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-3 text-[12px] leading-relaxed text-[#64748b]">{hit.text}</p>
                    </article>
                  ))}
                  {!testing && testHits.length === 0 && testQuery && !testError && (
                    <p className="py-4 text-center text-[12.5px] text-[#94a3b8]">No matching chunks found.</p>
                  )}
                </div>
              </form>
            </DialogContent>
          </Dialog>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <button className="inline-flex h-9.5 items-center gap-2 rounded-lg bg-[#0f172a] px-4 text-[13.5px] font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.08)] transition-colors hover:bg-[#1e293b]">
                <Plus className="size-4" strokeWidth={2.2} />
                Add Content
                <ChevronDown className="size-3.5 opacity-70" />
              </button>
            </DialogTrigger>
            <DialogContent title="Add content" description="Create a document and index it for AI retrieval.">
              <form onSubmit={submitContent} className="space-y-3">
                {kbs.length > 0 && (
                  <select
                    value={addKbId || kbs[0].id}
                    onChange={(event) => setAddKbId(event.target.value)}
                    className="h-10 w-full rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] outline-none focus:border-[#93b4f5]"
                  >
                    {kbs.map((kb) => (
                      <option key={kb.id} value={kb.id}>
                        {kb.name}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  value={addTitle}
                  onChange={(event) => setAddTitle(event.target.value)}
                  placeholder="Document title"
                  className="h-10 w-full rounded-lg border border-[#e2e8f0] px-3 text-[13px] outline-none focus:border-[#93b4f5] focus:ring-2 focus:ring-[#2563eb]/15"
                />
                <textarea
                  value={addContent}
                  onChange={(event) => setAddContent(event.target.value)}
                  placeholder="Paste the content your agent should know..."
                  rows={8}
                  className="w-full rounded-lg border border-[#e2e8f0] p-3 text-[13px] outline-none focus:border-[#93b4f5] focus:ring-2 focus:ring-[#2563eb]/15"
                />
                {formError && <p className="text-[12.5px] text-[#dc2626]">{formError}</p>}
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 w-full rounded-lg bg-[#0f172a] text-[13px] font-medium text-white disabled:opacity-50"
                >
                  {saving ? "Saving and indexing..." : "Add and index"}
                </button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Content grid */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_345px]">
        {/* Primary column */}
        <div className="min-w-0 space-y-5">
          {/* Unified KPI strip */}
          <div className="rounded-[14px] border border-[#e5e7eb] bg-[#f8f9fa] p-1">
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-[12.5px] font-medium text-[#374151]">Knowledge Overview</span>
              <span className="text-[11.5px] text-[#6b7280]">Indexed &amp; synced</span>
            </div>
            <div className="grid grid-cols-1 divide-y divide-[#e5e7eb] overflow-hidden rounded-[10px] border border-[#e5e7eb] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4">
              {kpis.map((kpi, i) => (
                <KbMetricCard key={kpi.id} kpi={kpi} index={i} />
              ))}
            </div>
          </div>

          {knowledge.error ? (
            <div className="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13px] text-[#b91c1c]">
              {errorMessage(knowledge.error)}
            </div>
          ) : null}

          {/* Table */}
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={motionDelay(1)}>
            <Panel className="overflow-hidden">
              {/* Tabs + search */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] bg-[#f8f9fa] px-4 py-2.5">
                <div className="inline-flex flex-wrap items-center rounded-lg border border-[#e5e7eb] bg-[#f3f4f6] p-0.5">
                  {tabs.map((t) => (
                    <button
                      key={t.key}
                      onClick={() => setTab(t.key)}
                      role="tab"
                      aria-selected={tab === t.key}
                      className={cn(
                        "flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-all",
                        tab === t.key
                          ? "bg-white text-[#0f172a] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                          : "text-[#6b7280] hover:text-[#0f172a]",
                      )}
                    >
                      {t.label}
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold leading-none",
                          tab === t.key ? "bg-[#f3f4f6] text-[#0f172a]" : "text-[#9ca3af]",
                        )}
                      >
                        {t.count}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 pb-3">
                  <div className="flex h-9 w-[220px] items-center gap-2 rounded-[10px] border border-[#e8ebf1] bg-[#f7f8fb] px-3 transition-colors focus-within:border-[#c7d7f5] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2563eb]/15">
                    <Search className="size-3.5 shrink-0 text-[#94a3b8]" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search knowledge base..."
                      aria-label="Search knowledge base"
                      className="w-full bg-transparent text-[12.5px] text-[#0f172a] outline-none placeholder:text-[#94a3b8]"
                    />
                  </div>
                  <button className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[12.5px] font-medium text-[#334155] transition-colors hover:bg-[#f8fafc]">
                    <ListFilter className="size-3.5 text-[#64748b]" /> Filters
                  </button>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#eef1f6] text-[12px] font-medium text-[#94a3b8]">
                      <th className="w-10 py-3 pl-5 font-medium">
                        <input type="checkbox" aria-label="Select all" className="size-3.5 accent-[#2563eb]" />
                      </th>
                      <th className="py-3 font-medium">Name</th>
                      <th className="py-3 font-medium">Type</th>
                      <th className="py-3 font-medium">Source</th>
                      <th className="py-3 font-medium">Status</th>
                      <th className="py-3 font-medium">Last Updated</th>
                      <th className="py-3 font-medium">Chunks</th>
                      <th className="py-3 pr-5 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item) => (
                      <KbRow key={item.id} item={item} />
                    ))}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-[13px] text-[#94a3b8]">
                          {knowledge.loading
                            ? "Loading knowledge base..."
                            : tab === "notion" || tab === "api"
                              ? "No items in this source yet."
                              : items.length === 0
                                ? "No documents yet. Add content to get started."
                                : "No content matches your search."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef1f6] px-5 py-3.5">
                <p className="text-[12.5px] text-[#94a3b8]">
                  Showing {rows.length === 0 ? 0 : 1} to {rows.length} of {rows.length} items
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    aria-label="Previous page"
                    className="flex size-8 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#64748b] transition-colors hover:bg-[#f1f5f9]"
                  >
                    <ChevronRight className="size-4 rotate-180" />
                  </button>
                  {Array.from({ length: Math.max(1, Math.ceil(rows.length / 10)) }, (_, index) => index + 1).map((p) => (
                    <button
                      key={p}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-lg text-[12.5px] font-medium transition-colors",
                        p === 1 ? "bg-[#2563eb] text-white" : "text-[#475569] hover:bg-[#f1f5f9]",
                      )}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    aria-label="Next page"
                    className="flex size-8 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#64748b] transition-colors hover:bg-[#f1f5f9]"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                  <SelectMenu
                    value="10 per page"
                    options={["10 per page", "20 per page", "50 per page"]}
                    onChange={() => undefined}
                    className="ml-2 h-8.5 text-[12.5px]"
                  />
                </div>
              </div>
            </Panel>
          </motion.div>
        </div>

        {/* Right column */}
        <div className="min-w-0 space-y-5">
          <KbStatusCard items={items} />
          <AddKnowledgeCard onAdd={() => setAddOpen(true)} />
          <ConnectedSourcesCard kbs={kbs} />
          <AiUsageCard items={items} />
        </div>
      </div>
    </div>
  )
}

/* ------------------------------- metric card ------------------------------- */

const kpiTones = {
  blue: {
    iconBg: "bg-[#dbeafe] text-[#2563eb]",
    bar: "#3b82f6",
    icon: FileText,
  },
  green: {
    iconBg: "bg-[#dcfce7] text-[#16a34a]",
    bar: "#22c55e",
    icon: Database,
  },
  purple: {
    iconBg: "bg-[#f3e8ff] text-[#9333ea]",
    bar: "#a855f7",
    icon: HelpCircle,
  },
  blue2: {
    iconBg: "bg-[#e0e7ff] text-[#4f46e5]",
    bar: "#6366f1",
    icon: Globe,
  },
} as const

function KbMetricCard({ kpi }: { kpi: (typeof kbKpis)[number]; index: number }) {
  const t = kpiTones[kpi.tone]
  const Icon = t.icon
  const data = kpi.sparkline.map((v, i) => ({ i, v }))

  return (
    <div className="p-4">
      <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#6b7280]">
        <Icon className="size-3.5" strokeWidth={1.9} />
        <h3 className="truncate">{kpi.title}</h3>
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="text-[24px] font-semibold leading-none tracking-[-0.02em] text-[#0f172a] tabular-nums">
          {kpi.display}
        </p>
        <div className="h-[28px] w-[64px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }} barCategoryGap="22%">
              <Bar dataKey="v" fill={t.bar} radius={[2, 2, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <p className="mt-2 flex items-center gap-1 text-[11.5px]">
        <span className="inline-flex items-center gap-0.5 font-medium text-[#16a34a]">
          <ArrowUp className="size-3" strokeWidth={2.3} />
          {kpi.deltaPct}%
        </span>
        <span className="text-[#6b7280]">vs last month</span>
      </p>
    </div>
  )
}

/* -------------------------------- table row -------------------------------- */

function KbRow({ item }: { item: KbItem }) {
  return (
    <tr className="cursor-pointer border-b border-[#f1f5f9] text-[13px] transition-colors last:border-b-0 hover:bg-[#f8fafc]">
      <td className="py-3 pl-5" onClick={(e) => e.stopPropagation()}>
        <input type="checkbox" aria-label={`Select ${item.name}`} className="size-3.5 accent-[#2563eb]" />
      </td>
      <td className="py-3">
        <span className="flex items-center gap-3">
          <KbIcon kind={item.icon} className="size-9 shrink-0" />
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-semibold text-[#0f172a]">{item.name}</span>
            <span className="block truncate text-[11.5px] text-[#94a3b8]">{item.subtitle}</span>
          </span>
        </span>
      </td>
      <td className="py-3">
        <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium", typeTones[item.type])}>
          {item.type}
        </span>
      </td>
      <td className="py-3 text-[#475569]">{item.source}</td>
      <td className="py-3">
        <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium", statusTones[item.status])}>
          {item.status}
        </span>
      </td>
      <td className="py-3">
        <span className="block text-[12.5px] text-[#334155]">{item.updatedDate}</span>
        <span className="block text-[11.5px] text-[#94a3b8]">{item.updatedBy}</span>
      </td>
      <td className="py-3 tabular-nums text-[#475569]">{item.chunks}</td>
      <td className="py-3 pr-5" onClick={(e) => e.stopPropagation()}>
        <span className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Actions for ${item.name}`}
              className="flex size-8 items-center justify-center rounded-lg text-[#94a3b8] transition-colors hover:bg-[#f1f5f9] hover:text-[#475569] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]/40"
            >
              <MoreVertical className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>View details</DropdownMenuItem>
              <DropdownMenuItem>Re-index</DropdownMenuItem>
              <DropdownMenuItem>Download</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-[#dc2626] data-[highlighted]:bg-[#fef2f2] data-[highlighted]:text-[#dc2626]">
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
      </td>
    </tr>
  )
}

/* ------------------------------ right column ------------------------------ */

function KbStatusCard({ items }: { items: KbItem[] }) {
  const status = kbStatus.map((entry) => ({
    ...entry,
    value: items.filter((item) => item.status === entry.label).length,
  }))
  const indexed = items.filter((item) => item.status === "Indexed").length
  const indexRate = items.length === 0 ? 0 : Math.round((indexed / items.length) * 100)

  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={motionDelay(0)}>
      <Panel className="px-5 pb-5 pt-5">
        <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">
          Knowledge Base Status
        </h2>
        <div className="mt-3 flex items-center gap-4">
          <div className="relative h-[148px] w-[148px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={status}
                  dataKey="value"
                  innerRadius={52}
                  outerRadius={70}
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={2}
                  stroke="none"
                  animationDuration={900}
                >
                  {status.map((s) => (
                    <Cell key={s.label} fill={s.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[22px] font-bold tracking-[-0.02em] text-[#0f172a]">{indexRate}%</span>
              <span className="text-[11.5px] text-[#94a3b8]">Indexed</span>
            </span>
          </div>
          <div className="min-w-0 flex-1 space-y-2.5">
            {status.map((s) => (
              <div key={s.label} className="flex items-center gap-2 text-[12.5px]">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                <span className="text-[#475569]">{s.label}</span>
                <span className="ml-auto font-semibold text-[#0f172a]">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </Panel>
    </motion.div>
  )
}

const actionIcons = {
  upload: { Icon: Upload, cls: "bg-[#dbeafe] text-[#2563eb]" },
  globe: { Icon: Globe, cls: "bg-[#dcfce7] text-[#16a34a]" },
  faq: { Icon: HelpCircle, cls: "bg-[#ffedd5] text-[#ea580c]" },
  db: { Icon: Database, cls: "bg-[#ccfbf1] text-[#0d9488]" },
} as const

function AddKnowledgeCard({ onAdd }: { onAdd: () => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={motionDelay(1)}>
      <Panel className="px-5 pb-3 pt-5">
        <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">Add Knowledge</h2>
        <div className="mt-1">
          {addKnowledgeActions.map((a) => {
            const { Icon, cls } = actionIcons[a.icon]
            return (
              <button
                key={a.id}
                onClick={onAdd}
                className="flex w-full items-center gap-3 border-b border-[#eef1f6] py-3 text-left transition-colors last:border-b-0 hover:bg-[#f8fafc]"
              >
                <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-[10px]", cls)}>
                  <Icon className="size-4" strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-[#0f172a]">{a.title}</span>
                  <span className="block truncate text-[12px] text-[#94a3b8]">{a.sub}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-[#cbd5e1]" />
              </button>
            )
          })}
        </div>
      </Panel>
    </motion.div>
  )
}

function SourceIcon({ kind }: { kind: (typeof connectedSources)[number]["icon"] }) {
  if (kind === "notion") {
    return (
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[#0f172a] text-[13px] font-bold text-white">
        N
      </span>
    )
  }
  if (kind === "drive") {
    return (
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[#f8fafc]">
        <svg viewBox="0 0 24 24" className="size-4.5" aria-hidden>
          <path d="M8.2 3h7.6L22 15.6H14.4L8.2 3Z" fill="#ffc107" />
          <path d="M8.2 3 1 15.6 4.8 22l7.2-12.6L8.2 3Z" fill="#1e88e5" />
          <path d="M14.4 15.6H22l-3.8 6.4H10.6l3.8-6.4Z" fill="#4caf50" />
        </svg>
      </span>
    )
  }
  if (kind === "postgres") {
    return (
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[#eff6ff] text-[#1d4ed8]">
        <Database className="size-4" />
      </span>
    )
  }
  if (kind === "api") {
    return (
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[#f3e8ff] text-[#7c3aed]">
        <Link2 className="size-4" />
      </span>
    )
  }
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[#dbeafe] text-[#2563eb]">
      <Globe className="size-4" />
    </span>
  )
}

function ConnectedSourcesCard({ kbs }: { kbs: SupportKnowledgeBase[] }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={motionDelay(2)}>
      <Panel>
        <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
          <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">
            Connected Sources
          </h2>
          <button className="text-[12.5px] font-medium text-[#2563eb] hover:underline">View All</button>
        </div>
        <div className="px-3.5 pb-4">
          {kbs.map((kb) => (
            <div
              key={kb.id}
              className="flex items-center gap-3 rounded-[12px] px-1.5 py-2.5 transition-colors hover:bg-[#f8fafc]"
            >
              <SourceIcon kind="postgres" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-[#0f172a]">{kb.name}</span>
                <span className="block truncate text-[11.5px] text-[#94a3b8]">
                  {kb.description || `${kb.embedding_dimensions}-dim embeddings`}
                </span>
              </span>
              <span className="inline-flex shrink-0 rounded-full bg-[#ecfdf5] px-2 py-0.5 text-[11px] font-medium text-[#059669]">
                {kb.status}
              </span>
              <button
                aria-label={`Options for ${kb.name}`}
                className="flex size-7 shrink-0 items-center justify-center rounded-lg text-[#94a3b8] transition-colors hover:bg-[#f1f5f9] hover:text-[#475569]"
              >
                <MoreVertical className="size-4" />
              </button>
            </div>
          ))}
          {kbs.length === 0 && (
            <p className="px-2 py-4 text-center text-[12.5px] text-[#94a3b8]">No knowledge bases yet.</p>
          )}
        </div>
      </Panel>
    </motion.div>
  )
}

function AiUsageCard({ items }: { items: KbItem[] }) {
  const chunks = items.reduce((total, item) => total + Number(item.chunks.replace(/,/g, "") || 0), 0)
  const data = (items.length > 0 ? items.slice(0, 12).map((item) => Number(item.chunks.replace(/,/g, "") || 0)) : [0]).map(
    (value, index) => ({ i: index, v: value }),
  )

  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={motionDelay(3)}>
      <Panel className="px-5 pb-5 pt-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">AI Usage</h2>
          <SelectMenu
            value="This Month"
            options={["This Month", "Last Month", "Last 90 Days"]}
            onChange={() => undefined}
            className="h-8 text-[12.5px]"
          />
        </div>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-[12.5px] text-[#64748b]">Indexed chunks</p>
            <p className="mt-1.5 text-[24px] font-bold leading-none tracking-[-0.02em] text-[#0f172a]">
              {chunks.toLocaleString()}
            </p>
            <p className="mt-2 text-[12.5px] font-medium text-[#64748b]">
              Across {items.length} document{items.length === 1 ? "" : "s"}
            </p>
          </div>
          <div className="h-[56px] w-[120px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="kb-usage" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgba(37,99,235,0.18)" />
                    <stop offset="100%" stopColor="rgba(37,99,235,0)" />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke="#2563eb"
                  strokeWidth={1.8}
                  fill="url(#kb-usage)"
                  animationDuration={900}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </Panel>
    </motion.div>
  )
}

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileText,
  Inbox,
  ListTodo,
  Loader2,
  Mail,
  MessageCircle,
  MoreVertical,
  Phone,
  Plus,
  Search,
  Send,
  Sparkles,
  Ticket as TicketIcon,
  UserRound,
} from "lucide-react"
import { Area, AreaChart, ResponsiveContainer } from "recharts"
import { motion } from "framer-motion"
import { useNavigate, useSearchParams } from "react-router-dom"
import { Panel } from "@/components/ui/panel"
import { SelectMenu } from "@/components/ui/select-menu"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { useToast } from "@/components/ui/toast"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown"
import { useAuth } from "@/auth/AuthProvider"
import { useSupportData } from "@/hooks/use-support-data"
import { errorMessage, listAllMembers } from "@/lib/api"
import type { Member } from "@/lib/api-types"
import {
  createTicket,
  getConversation,
  getTicket,
  getTicketStats,
  listTickets,
  replyToConversation,
  updateTicket,
} from "@/lib/support-api"
import type {
  ConversationDetail,
  Ticket,
  TicketPriority,
  TicketStats,
  TicketStatus,
} from "@/lib/support-types"
import { cn, formatDate, formatTimestamp } from "@/lib/utils"

/* ---------------------------------- helpers ---------------------------------- */

const statusMeta: Record<TicketStatus, { label: string; className: string }> = {
  open: { label: "Open", className: "bg-[#fef2f2] text-[#dc2626]" },
  pending: { label: "Pending", className: "bg-[#fff7ed] text-[#c2410c]" },
  resolved: { label: "Resolved", className: "bg-[#ecfdf5] text-[#059669]" },
  closed: { label: "Closed", className: "bg-[#f1f5f9] text-[#64748b]" },
}

const priorityMeta: Record<TicketPriority, { label: string; className: string }> = {
  urgent: { label: "Urgent", className: "bg-[#fee2e2] text-[#b91c1c]" },
  high: { label: "High", className: "bg-[#fef2f2] text-[#dc2626]" },
  medium: { label: "Medium", className: "bg-[#fff7ed] text-[#c2410c]" },
  low: { label: "Low", className: "bg-[#ecfdf5] text-[#059669]" },
}

const STATUSES: TicketStatus[] = ["open", "pending", "resolved", "closed"]
const PRIORITIES: TicketPriority[] = ["urgent", "high", "medium", "low"]

const avatarPalette = [
  { bg: "#dbeafe", fg: "#2563eb" },
  { bg: "#dcfce7", fg: "#16a34a" },
  { bg: "#f3e8ff", fg: "#7c3aed" },
  { bg: "#ccfbf1", fg: "#0d9488" },
  { bg: "#ffedd5", fg: "#c2410c" },
  { bg: "#fee2e2", fg: "#dc2626" },
]

function paletteFor(key: string) {
  let hash = 0
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return avatarPalette[hash % avatarPalette.length]
}

type ChannelKey = "web" | "voice" | "whatsapp" | "email" | "manual"

function channelOf(ticket: Ticket): { key: ChannelKey; label: string } {
  switch (ticket.channel) {
    case "web":
    case "chat":
      return { key: "web", label: "Website chat" }
    case "voice":
    case "phone":
      return { key: "voice", label: "Voice call" }
    case "whatsapp":
      return { key: "whatsapp", label: "WhatsApp" }
    case "email":
      return { key: "email", label: "Email" }
    default:
      return ticket.conversation_id
        ? { key: "web", label: ticket.channel ?? "Conversation" }
        : { key: "manual", label: "Created manually" }
  }
}

function customerOf(ticket: Ticket): { name: string; contact: string } {
  const name = ticket.contact_name || ticket.contact_email || ticket.contact_phone
  if (name) {
    const contact = [ticket.contact_phone, ticket.contact_email].find((v) => v && v !== name) ?? ""
    return { name, contact }
  }
  if (ticket.conversation_id) return { name: "Website visitor", contact: "No contact details shared" }
  return { name: "No customer linked", contact: "" }
}

function ticketCode(ticket: Ticket) {
  return `#TK-${ticket.number}`
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12.04 2c-5.5 0-9.96 4.46-9.96 9.96 0 1.76.46 3.44 1.32 4.94L2 22l5.24-1.38a9.93 9.93 0 0 0 4.8 1.24c5.5 0 9.96-4.46 9.96-9.96S17.54 2 12.04 2Zm0 18.1c-1.52 0-3.02-.4-4.32-1.18l-.3-.18-3.12.82.84-3.04-.2-.32a8.05 8.05 0 0 1-1.24-4.24c0-4.46 3.62-8.1 8.06-8.1 4.46 0 8.08 3.64 8.08 8.1 0 4.46-3.64 8.14-7.8 8.14Zm4.44-6.06c-.24-.12-1.42-.7-1.64-.78-.22-.08-.38-.12-.54.12-.16.24-.62.78-.76.94-.14.16-.28.18-.52.06-.24-.12-1.02-.38-1.94-1.2-.72-.64-1.2-1.42-1.34-1.66-.14-.24-.02-.38.1-.5.1-.1.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.3-.74-1.78-.2-.46-.4-.4-.54-.4h-.46c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2 0 1.18.86 2.32.98 2.48.12.16 1.7 2.6 4.1 3.64.58.24 1.02.38 1.38.5.58.18 1.1.16 1.52.1.46-.08 1.42-.58 1.62-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28Z" />
    </svg>
  )
}

function ChannelIcon({ channel, className }: { channel: ChannelKey; className?: string }) {
  if (channel === "whatsapp") return <WhatsAppIcon className={cn("text-[#16a34a]", className)} />
  if (channel === "email") return <Mail className={cn("text-[#2563eb]", className)} />
  if (channel === "voice") return <Phone className={cn("text-[#16a34a]", className)} />
  if (channel === "manual") return <FileText className={cn("text-[#64748b]", className)} />
  return <MessageCircle className={cn("text-[#2563eb]", className)} />
}

function initialsOf(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  )
}

function motionDelay(index: number) {
  return { duration: 0.45, delay: index * 0.06, ease: [0.21, 0.5, 0.4, 1] as const }
}

const RANGES = [
  { label: "Last 7 days", days: 7 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 90 days", days: 90 },
]
const PAGE_SIZES = [10, 20, 50]

/* ------------------------------------ page ------------------------------------ */

type TicketsTab = "all" | TicketStatus

export function Tickets() {
  const { user, can } = useAuth()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const canManage = can("conversations:manage")

  const [tab, setTab] = useState<TicketsTab>("all")
  const [priority, setPriority] = useState<"all" | TicketPriority>("all")
  const [query, setQuery] = useState("")
  const [debouncedQuery, setDebouncedQuery] = useState("")
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [rangeDays, setRangeDays] = useState(30)
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get("id"))
  const [refreshKey, setRefreshKey] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => setPage(1), [tab, priority, debouncedQuery, perPage])

  // Deep links from notifications: /tickets?id=<ticket id>
  useEffect(() => {
    const id = searchParams.get("id")
    if (id) setSelectedId(id)
  }, [searchParams])

  const listKey = JSON.stringify({ tab, priority, debouncedQuery, page, perPage, refreshKey })
  const ticketsData = useSupportData(listKey, (signal) =>
    listTickets(
      {
        status: tab === "all" ? undefined : tab,
        priority: priority === "all" ? undefined : priority,
        q: debouncedQuery || undefined,
        page,
        per_page: perPage,
      },
      signal,
    ),
  )
  const statsData = useSupportData(`stats-${rangeDays}-${refreshKey}`, (signal) =>
    getTicketStats(rangeDays, signal),
  )
  const membersData = useSupportData("ticket-members", () => listAllMembers().catch(() => [] as Member[]))

  const members = membersData.data ?? []
  const memberName = (userId: string | null) => {
    if (!userId) return null
    if (userId === user.id) return `${user.full_name} (you)`
    return members.find((m) => m.user_id === userId)?.name ?? "Teammate"
  }

  const rows = ticketsData.data?.items ?? []
  const total = ticketsData.data?.total ?? 0
  const stats = statsData.data

  useEffect(() => {
    if (!selectedId && rows[0]) setSelectedId(rows[0].id)
  }, [rows, selectedId])

  const refresh = () => setRefreshKey((k) => k + 1)

  const select = (id: string) => {
    setSelectedId(id)
    if (searchParams.get("id")) setSearchParams({}, { replace: true })
  }

  const applyUpdate = async (ticket: Ticket, input: Parameters<typeof updateTicket>[1], message: string) => {
    try {
      await updateTicket(ticket.id, input)
      toast({ title: message, description: `${ticketCode(ticket)} · ${ticket.subject}`, variant: "success" })
      refresh()
    } catch (error) {
      toast({ title: "Could not update the ticket", description: errorMessage(error), variant: "error" })
    }
  }

  const tabs: { key: TicketsTab; label: string; count: number | null }[] = [
    { key: "all", label: "All Tickets", count: stats?.total ?? null },
    ...STATUSES.map((s) => ({ key: s as TicketsTab, label: statusMeta[s].label, count: stats?.by_status[s] ?? null })),
  ]

  const pages = Math.max(1, Math.ceil(total / perPage))
  const firstShown = total === 0 ? 0 : (page - 1) * perPage + 1
  const lastShown = Math.min(total, page * perPage)

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0f172a]">Tickets</h1>
          <p className="mt-0.5 text-[13px] text-[#6b7280]">
            Manage and resolve customer support tickets across all channels.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SelectMenu
            value={RANGES.find((r) => r.days === rangeDays)?.label ?? RANGES[1].label}
            options={RANGES.map((r) => r.label)}
            onChange={(label) => setRangeDays(RANGES.find((r) => r.label === label)?.days ?? 30)}
            icon={<CalendarDays className="size-3.5 text-[#6b7280]" />}
            className="h-8 pr-2.5 pl-3 text-[12.5px]"
          />
          {canManage && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
            >
              <Plus className="size-3.5" strokeWidth={2.2} />
              Create Ticket
            </button>
          )}
        </div>
      </div>

      {/* Unified KPI strip */}
      <div className="mb-5 rounded-[14px] border border-[#e5e7eb] bg-[#f8f9fa] p-1">
        <div className="flex items-center justify-between px-3 py-2">
          <span className="text-[12.5px] font-medium text-[#374151]">Ticket Overview</span>
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#16a34a]">
            <span className="size-1.5 rounded-full bg-[#16a34a]" />
            Live
          </span>
        </div>
        <div className="grid grid-cols-1 divide-y divide-[#e5e7eb] overflow-hidden rounded-[10px] border border-[#e5e7eb] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-3 xl:grid-cols-5">
          {ticketKpis(stats, rangeDays).map((kpi) => (
            <TicketMetricCard key={kpi.id} kpi={kpi} loading={statsData.loading && !stats} />
          ))}
        </div>
        {statsData.error != null && (
          <p className="px-3 pb-1 pt-2 text-[12px] text-[#dc2626]">{errorMessage(statsData.error)}</p>
        )}
      </div>

      {/* Content grid */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
        {/* Table panel */}
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={motionDelay(1)}>
          <Panel className="overflow-hidden">
            {/* Tabs + filters */}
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
                    {t.count !== null && (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold leading-none",
                          tab === t.key ? "bg-[#f3f4f6] text-[#0f172a]" : "text-[#9ca3af]",
                        )}
                      >
                        {t.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex h-8 w-52 items-center gap-2 rounded-lg border border-[#e5e7eb] bg-white px-2.5 focus-within:border-[#c7d7f5] focus-within:ring-2 focus-within:ring-[#2563eb]/15">
                  <Search className="size-3.5 shrink-0 text-[#9ca3af]" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search subject, customer, #id"
                    aria-label="Search tickets"
                    className="w-full bg-transparent text-[12.5px] text-[#0f172a] outline-none placeholder:text-[#9ca3af]"
                  />
                </label>
                <SelectMenu
                  value={priority === "all" ? "All Priority" : priorityMeta[priority].label}
                  options={["All Priority", ...PRIORITIES.map((p) => priorityMeta[p].label)]}
                  onChange={(label) =>
                    setPriority(PRIORITIES.find((p) => priorityMeta[p].label === label) ?? "all")
                  }
                  className="h-8 text-[12.5px]"
                />
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#eef1f6] text-[12px] font-medium text-[#94a3b8]">
                    <th className="py-3 pl-5 font-medium">ID</th>
                    <th className="py-3 font-medium">Customer</th>
                    <th className="py-3 font-medium">Subject</th>
                    <th className="py-3 font-medium">Channel</th>
                    <th className="py-3 font-medium">Priority</th>
                    <th className="py-3 font-medium">Status</th>
                    <th className="py-3 font-medium">Assignee</th>
                    <th className="py-3 font-medium">Updated</th>
                    <th className="w-10 py-3 pr-5" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <TicketTableRow
                      key={row.id}
                      row={row}
                      assignee={memberName(row.assignee_user_id)}
                      selected={row.id === selectedId}
                      canManage={canManage}
                      onSelect={() => select(row.id)}
                      onUpdate={(input, message) => void applyUpdate(row, input, message)}
                      onAssignToMe={() =>
                        void applyUpdate(row, { assignee_user_id: user.id }, "Ticket assigned to you")
                      }
                    />
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-[13px] text-[#94a3b8]">
                        {ticketsData.loading ? (
                          <span className="inline-flex items-center gap-2">
                            <Loader2 className="size-4 animate-spin" /> Loading tickets…
                          </span>
                        ) : ticketsData.error ? (
                          <span className="text-[#dc2626]">{errorMessage(ticketsData.error)}</span>
                        ) : debouncedQuery || tab !== "all" || priority !== "all" ? (
                          "No tickets match your filters."
                        ) : (
                          "No tickets yet. Tickets appear here when the AI escalates an issue or a teammate creates one."
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef1f6] px-5 py-3.5">
              <p className="text-[12.5px] text-[#94a3b8]">
                Showing {firstShown} to {lastShown} of {total} tickets
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="flex size-8 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#64748b] transition-colors hover:bg-[#f1f5f9] disabled:opacity-40"
                >
                  <ChevronRight className="size-4 rotate-180" />
                </button>
                {pageWindow(page, pages).map((p, i) =>
                  p === null ? (
                    <span key={`gap-${i}`} className="px-1 text-[12.5px] text-[#94a3b8]">
                      …
                    </span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      aria-current={p === page ? "page" : undefined}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-lg text-[12.5px] font-medium transition-colors",
                        p === page ? "bg-[#2563eb] text-white" : "text-[#475569] hover:bg-[#f1f5f9]",
                      )}
                    >
                      {p}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={page >= pages}
                  onClick={() => setPage((p) => Math.min(pages, p + 1))}
                  className="flex size-8 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#64748b] transition-colors hover:bg-[#f1f5f9] disabled:opacity-40"
                >
                  <ChevronRight className="size-4" />
                </button>
                <SelectMenu
                  value={`${perPage} per page`}
                  options={PAGE_SIZES.map((n) => `${n} per page`)}
                  onChange={(label) => setPerPage(Number.parseInt(label, 10))}
                  className="ml-2 h-8.5 text-[12.5px]"
                />
              </div>
            </div>
          </Panel>
        </motion.div>

        {/* Detail panel */}
        <TicketDetailPanel
          ticketId={selectedId}
          refreshKey={refreshKey}
          canManage={canManage}
          memberName={memberName}
          onUpdate={(ticket, input, message) => void applyUpdate(ticket, input, message)}
          onAssignToMe={(ticket) =>
            void applyUpdate(ticket, { assignee_user_id: user.id }, "Ticket assigned to you")
          }
        />
      </div>

      <CreateTicketDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        members={members}
        onCreated={(ticket) => {
          setTab("all")
          setQuery("")
          setSelectedId(ticket.id)
          refresh()
        }}
      />
    </div>
  )
}

/** Page numbers to show, with null for a gap: 1 … 4 5 6 … 19 */
function pageWindow(current: number, pages: number): (number | null)[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  const set = new Set([1, pages, current - 1, current, current + 1].filter((p) => p >= 1 && p <= pages))
  const sorted = [...set].sort((a, b) => a - b)
  const result: (number | null)[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) result.push(null)
    result.push(p)
  })
  return result
}

/* ------------------------------- metric card ------------------------------- */

const toneStyles = {
  blue: {
    line: "#2563eb",
    fill: ["rgba(37,99,235,0.18)", "rgba(37,99,235,0)"],
    icon: TicketIcon,
  },
  orange: {
    line: "#f97316",
    fill: ["rgba(249,115,22,0.18)", "rgba(249,115,22,0)"],
    icon: Inbox,
  },
  purple: {
    line: "#a855f7",
    fill: ["rgba(168,85,247,0.18)", "rgba(168,85,247,0)"],
    icon: ListTodo,
  },
  green: {
    line: "#22c55e",
    fill: ["rgba(34,197,94,0.18)", "rgba(34,197,94,0)"],
    icon: CheckCircle2,
  },
  red: {
    line: "#ef4444",
    fill: ["rgba(239,68,68,0.18)", "rgba(239,68,68,0)"],
    icon: AlertTriangle,
  },
} as const

interface TicketKpi {
  id: string
  title: string
  value: number
  tone: keyof typeof toneStyles
  note: string
  sparkline: number[] | null
}

function ticketKpis(stats: TicketStats | null, days: number): TicketKpi[] {
  const total = stats?.total ?? 0
  const share = (n: number) => (total ? `${Math.round((n / total) * 100)}% of all tickets` : "No tickets yet")
  const created = stats?.daily.map((d) => d.created) ?? null
  const resolvedDaily = stats?.daily.map((d) => d.resolved) ?? null
  const sum = (values: number[] | null) => (values ?? []).reduce((a, b) => a + b, 0)
  const open = stats?.by_status.open ?? 0
  const pending = stats?.by_status.pending ?? 0
  const resolved = (stats?.by_status.resolved ?? 0) + (stats?.by_status.closed ?? 0)
  const urgent = (stats?.by_priority.urgent ?? 0) + (stats?.by_priority.high ?? 0)
  return [
    { id: "total", title: "Total Tickets", value: total, tone: "blue", note: `${sum(created)} created in the last ${days} days`, sparkline: created },
    { id: "open", title: "Open", value: open, tone: "orange", note: share(open), sparkline: null },
    { id: "pending", title: "Pending", value: pending, tone: "purple", note: share(pending), sparkline: null },
    { id: "resolved", title: "Resolved / Closed", value: resolved, tone: "green", note: `${sum(resolvedDaily)} resolved in the last ${days} days`, sparkline: resolvedDaily },
    { id: "urgent", title: "High & Urgent", value: urgent, tone: "red", note: share(urgent), sparkline: null },
  ]
}

function TicketMetricCard({ kpi, loading }: { kpi: TicketKpi; loading: boolean }) {
  const t = toneStyles[kpi.tone]
  const Icon = t.icon
  const data = (kpi.sparkline ?? []).map((v, i) => ({ i, v }))

  return (
    <div className="p-4">
      <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#6b7280]">
        <Icon className="size-3.5" strokeWidth={1.9} />
        <h3 className="truncate">{kpi.title}</h3>
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="text-[24px] font-semibold leading-none tracking-[-0.02em] text-[#0f172a] tabular-nums">
          {loading ? "–" : kpi.value}
        </p>
        {data.length > 1 && (
          <div className="h-[28px] w-[68px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id={`tkpi-${kpi.id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={t.fill[0]} />
                    <stop offset="100%" stopColor={t.fill[1]} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke={t.line}
                  strokeWidth={1.5}
                  fill={`url(#tkpi-${kpi.id})`}
                  dot={false}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
      <p className="mt-2 truncate text-[11.5px] text-[#6b7280]">{loading ? "Loading…" : kpi.note}</p>
    </div>
  )
}

/* -------------------------------- table row -------------------------------- */

type UpdateInput = Parameters<typeof updateTicket>[1]

function TicketActions({
  ticket,
  canManage,
  onUpdate,
  onAssignToMe,
  label,
}: {
  ticket: Ticket
  canManage: boolean
  onUpdate: (input: UpdateInput, message: string) => void
  onAssignToMe: () => void
  label: string
}) {
  if (!canManage) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label}
        className="flex size-8 items-center justify-center rounded-lg text-[#94a3b8] transition-colors hover:bg-[#f1f5f9] hover:text-[#475569] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]/40"
      >
        <MoreVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={onAssignToMe}>Assign to me</DropdownMenuItem>
        <DropdownMenuSeparator />
        {STATUSES.filter((s) => s !== ticket.status).map((s) => (
          <DropdownMenuItem key={s} onSelect={() => onUpdate({ status: s }, `Marked ${statusMeta[s].label.toLowerCase()}`)}>
            Mark as {statusMeta[s].label.toLowerCase()}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {PRIORITIES.filter((p) => p !== ticket.priority).map((p) => (
          <DropdownMenuItem key={p} onSelect={() => onUpdate({ priority: p }, `Priority set to ${priorityMeta[p].label.toLowerCase()}`)}>
            Priority: {priorityMeta[p].label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function TicketTableRow({
  row,
  assignee,
  selected,
  canManage,
  onSelect,
  onUpdate,
  onAssignToMe,
}: {
  row: Ticket
  assignee: string | null
  selected: boolean
  canManage: boolean
  onSelect: () => void
  onUpdate: (input: UpdateInput, message: string) => void
  onAssignToMe: () => void
}) {
  const customer = customerOf(row)
  const color = paletteFor(row.contact_id ?? row.id)
  const status = statusMeta[row.status]
  const channel = channelOf(row)
  const assigneeColor = paletteFor(row.assignee_user_id ?? "none")

  return (
    <tr
      onClick={onSelect}
      className={cn(
        "cursor-pointer border-b border-[#f1f5f9] text-[13px] transition-colors last:border-b-0",
        selected ? "bg-[#eef4ff]" : "hover:bg-[#f8fafc]",
      )}
    >
      <td className="py-3.5 pl-5 font-semibold text-[#0f172a]">{ticketCode(row)}</td>
      <td className="py-3.5">
        <span className="flex items-center gap-2.5">
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-[11.5px] font-semibold"
            style={{ backgroundColor: color.bg, color: color.fg }}
          >
            {initialsOf(customer.name)}
          </span>
          <span className="min-w-0 max-w-[170px]">
            <span className="block truncate text-[13px] font-semibold text-[#0f172a]">{customer.name}</span>
            {customer.contact && (
              <span className="block truncate text-[11.5px] text-[#94a3b8]">{customer.contact}</span>
            )}
          </span>
        </span>
      </td>
      <td className="max-w-[200px] py-3.5">
        <span className="block truncate text-[#334155]">{row.subject}</span>
      </td>
      <td className="py-3.5">
        <span className="flex items-center gap-1.5 text-[12.5px] text-[#475569]">
          <ChannelIcon channel={channel.key} className="size-4" />
          {channel.label}
        </span>
      </td>
      <td className="py-3.5">
        <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium", priorityMeta[row.priority].className)}>
          {priorityMeta[row.priority].label}
        </span>
      </td>
      <td className="py-3.5">
        <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium", status.className)}>
          {status.label}
        </span>
      </td>
      <td className="py-3.5">
        {assignee ? (
          <span className="flex items-center gap-2">
            <span
              className="flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
              style={{ backgroundColor: assigneeColor.bg, color: assigneeColor.fg }}
            >
              {initialsOf(assignee)}
            </span>
            <span className="max-w-[120px] truncate text-[12.5px] text-[#334155]">{assignee}</span>
          </span>
        ) : (
          <span className="text-[12.5px] text-[#94a3b8]">Unassigned</span>
        )}
      </td>
      <td className="py-3.5 text-[#64748b]">{formatTimestamp(row.updated_at)}</td>
      <td className="py-3.5 pr-5" onClick={(e) => e.stopPropagation()}>
        <TicketActions
          ticket={row}
          canManage={canManage}
          onUpdate={onUpdate}
          onAssignToMe={onAssignToMe}
          label={`Actions for ${ticketCode(row)}`}
        />
      </td>
    </tr>
  )
}

/* ------------------------------ detail panel ------------------------------ */

function TicketDetailPanel({
  ticketId,
  refreshKey,
  canManage,
  memberName,
  onUpdate,
  onAssignToMe,
}: {
  ticketId: string | null
  refreshKey: number
  canManage: boolean
  memberName: (userId: string | null) => string | null
  onUpdate: (ticket: Ticket, input: UpdateInput, message: string) => void
  onAssignToMe: (ticket: Ticket) => void
}) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [tab, setTab] = useState("Conversation")
  const [draft, setDraft] = useState("")
  const [sending, setSending] = useState(false)
  const [conversationVersion, setConversationVersion] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)

  const ticketData = useSupportData(`ticket-${ticketId}-${refreshKey}`, (signal) =>
    ticketId ? getTicket(ticketId, signal) : Promise.resolve(null),
  )
  const ticket = ticketData.data
  const conversationId = ticket?.conversation_id ?? null
  const conversationData = useSupportData(`conv-${conversationId}-${conversationVersion}`, (signal) =>
    conversationId ? getConversation(conversationId, signal) : Promise.resolve(null as ConversationDetail | null),
  )
  const conversation = conversationData.data

  useEffect(() => {
    setTab("Conversation")
    setDraft("")
  }, [ticketId])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [conversation?.messages.length])

  const sources = useMemo(() => {
    const seen = new Map<string, { title: string; uri: string | null }>()
    for (const message of conversation?.messages ?? []) {
      for (const c of message.citations) {
        const id = String(c.document_id ?? c.title ?? "")
        if (id && !seen.has(id)) {
          seen.set(id, { title: String(c.title ?? "Untitled document"), uri: (c.source_uri as string | null) ?? null })
        }
      }
    }
    return [...seen.values()]
  }, [conversation])

  if (!ticketId || (!ticket && !ticketData.loading)) {
    return (
      <Panel className="flex min-h-[320px] flex-col items-center justify-center gap-2 p-8 text-center">
        <TicketIcon className="size-6 text-[#cbd5e1]" />
        <p className="text-[13px] font-medium text-[#475569]">
          {ticketData.error ? errorMessage(ticketData.error) : "Select a ticket to see its details."}
        </p>
      </Panel>
    )
  }
  if (!ticket) {
    return (
      <Panel className="flex min-h-[320px] items-center justify-center gap-2 text-[13px] text-[#94a3b8]">
        <Loader2 className="size-4 animate-spin" /> Loading ticket…
      </Panel>
    )
  }

  const status = statusMeta[ticket.status]
  const customer = customerOf(ticket)
  const channel = channelOf(ticket)
  const conversationClosed = conversation ? ["resolved", "closed"].includes(conversation.status) : true
  const createdBy = ticket.created_by === "ai" ? "AI agent" : (memberName(ticket.created_by) ?? "Teammate")

  const send = async () => {
    const text = draft.trim()
    if (!text || !conversationId) return
    setSending(true)
    try {
      await replyToConversation(conversationId, text)
      setDraft("")
      setConversationVersion((v) => v + 1)
    } catch (error) {
      toast({ title: "Reply not sent", description: errorMessage(error), variant: "error" })
    } finally {
      setSending(false)
    }
  }

  const details: { label: string; value: string }[] = [
    { label: "Ticket", value: ticketCode(ticket) },
    { label: "Status", value: status.label },
    { label: "Priority", value: priorityMeta[ticket.priority].label },
    { label: "Channel", value: channel.label },
    { label: "Assignee", value: memberName(ticket.assignee_user_id) ?? "Unassigned" },
    { label: "Created by", value: createdBy },
    { label: "Tags", value: ticket.tags.length ? ticket.tags.join(", ") : "—" },
    { label: "Created", value: formatDate(ticket.created_at) },
    { label: "Last updated", value: formatTimestamp(ticket.updated_at) },
  ]

  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={motionDelay(2)}>
      <Panel className="flex flex-col xl:h-[980px]">
        {/* Header */}
        <div className="flex items-center gap-2 border-b border-[#eef1f6] px-5 py-4">
          <span className="flex items-center gap-1 text-[16px] font-bold tracking-[-0.01em] text-[#0f172a]">
            {ticketCode(ticket)}
            <ChevronDown className="size-4 text-[#94a3b8]" />
          </span>
          <span className={cn("ml-auto inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium", status.className)}>
            {status.label}
          </span>
          <TicketActions
            ticket={ticket}
            canManage={canManage}
            onUpdate={(input, message) => onUpdate(ticket, input, message)}
            onAssignToMe={() => onAssignToMe(ticket)}
            label="Ticket options"
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Customer */}
          <div className="px-5 pt-4">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#d5e3fb] text-[13px] font-semibold text-[#2563eb]">
                {initialsOf(customer.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-semibold text-[#0f172a]">{customer.name}</span>
                {customer.contact && (
                  <span className="block truncate text-[12.5px] text-[#64748b]">{customer.contact}</span>
                )}
              </span>
              <span className="flex shrink-0 items-center gap-1">
                {ticket.contact_phone && (
                  <a
                    href={`tel:${ticket.contact_phone}`}
                    aria-label="Call customer"
                    className="flex size-8 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#475569] transition-colors hover:bg-[#f8fafc]"
                  >
                    <Phone className="size-3.5" />
                  </a>
                )}
                {conversationId && (
                  <button
                    type="button"
                    onClick={() => navigate(`/conversations?id=${conversationId}`)}
                    aria-label="Open conversation"
                    className="flex size-8 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#475569] transition-colors hover:bg-[#f8fafc]"
                  >
                    <MessageCircle className="size-3.5" />
                  </button>
                )}
                {ticket.contact_email && (
                  <a
                    href={`mailto:${ticket.contact_email}?subject=${encodeURIComponent(`${ticketCode(ticket)}: ${ticket.subject}`)}`}
                    aria-label="Email customer"
                    className="flex size-8 items-center justify-center rounded-lg border border-[#e2e8f0] bg-white text-[#475569] transition-colors hover:bg-[#f8fafc]"
                  >
                    <Mail className="size-3.5" />
                  </a>
                )}
              </span>
            </div>
            <p className="mt-2.5 flex items-center gap-1.5 text-[12px] text-[#94a3b8]">
              {ticket.created_by === "ai" ? <Sparkles className="size-3.5" /> : <UserRound className="size-3.5" />}
              Created by {createdBy}
              <span className="mx-1 text-[#dbe1ea]">·</span>
              {memberName(ticket.assignee_user_id) ?? "Unassigned"}
            </p>

            {/* Subject + meta */}
            <h3 className="mt-3.5 text-[15px] font-semibold leading-snug text-[#0f172a]">{ticket.subject}</h3>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-[#64748b]">
              <span className="flex items-center gap-1.5">
                <ChannelIcon channel={channel.key} className="size-3.5" />
                {channel.label}
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium",
                  priorityMeta[ticket.priority].className,
                )}
              >
                <span className="size-1.5 rounded-full bg-current" />
                {priorityMeta[ticket.priority].label}
              </span>
              <span>Created {formatDate(ticket.created_at)}</span>
              <span>Updated {formatTimestamp(ticket.updated_at)}</span>
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-3.5 flex items-center gap-5 border-b border-[#eef1f6] px-5">
            {["Conversation", "Details", "Summary"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cn(
                  "relative pb-2.5 pt-1 text-[12.5px] font-medium transition-colors",
                  "after:absolute after:inset-x-0 after:bottom-[-1px] after:h-[2.5px] after:rounded-full after:bg-[#2563eb] after:transition-opacity",
                  tab === t
                    ? "text-[#2563eb] after:opacity-100"
                    : "text-[#64748b] after:opacity-0 hover:text-[#0f172a]",
                )}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Tab body */}
          {tab === "Conversation" && (
            <div ref={scrollRef} className="space-y-3.5 px-5 py-4">
              {!conversationId && (
                <p className="rounded-[12px] border border-dashed border-[#e2e8f0] p-4 text-center text-[12.5px] text-[#94a3b8]">
                  This ticket isn't linked to a conversation. Its description is under Summary.
                </p>
              )}
              {conversationId && conversationData.loading && !conversation && (
                <p className="flex items-center justify-center gap-2 py-6 text-[12.5px] text-[#94a3b8]">
                  <Loader2 className="size-4 animate-spin" /> Loading conversation…
                </p>
              )}
              {conversationData.error != null && (
                <p className="text-[12.5px] text-[#dc2626]">{errorMessage(conversationData.error)}</p>
              )}
              {conversation?.messages
                .filter((m) => m.role !== "system")
                .map((m) => {
                  const time = new Date(m.created_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
                  if (m.role === "user") {
                    return (
                      <div key={m.id} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#d5e3fb] text-[11px] font-semibold text-[#2563eb]">
                          {initialsOf(customer.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block max-w-[260px] whitespace-pre-wrap rounded-2xl rounded-tl-md bg-[#f1f4f9] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#0f172a]">
                            {m.content}
                          </span>
                          <span className="mt-1 block pl-0.5 text-[11px] text-[#94a3b8]">{time}</span>
                        </span>
                      </div>
                    )
                  }
                  const human = m.role === "human"
                  return (
                    <div key={m.id} className="flex items-start gap-2">
                      <span
                        className={cn(
                          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                          human ? "bg-[#ecfdf5] text-[#059669]" : "bg-[#eef2ff] text-[#6366f1]",
                        )}
                      >
                        {human ? <UserRound className="size-4" /> : <Sparkles className="size-4" strokeWidth={2} />}
                      </span>
                      <span className="min-w-0">
                        <span
                          className={cn(
                            "block max-w-[280px] whitespace-pre-wrap rounded-2xl rounded-tl-md px-3.5 py-2.5 text-[12.5px] leading-relaxed",
                            human ? "bg-[#ecfdf5] text-[#064e3b]" : "bg-[#eef2ff] text-[#1e1b4b]",
                          )}
                        >
                          {m.content}
                        </span>
                        <span className="mt-1 block pl-0.5 text-[11px] text-[#94a3b8]">
                          {human ? "Agent" : "AI"} · {time}
                        </span>
                      </span>
                    </div>
                  )
                })}

              {sources.length > 0 && (
                <div className="rounded-[12px] bg-[#eff6ff] p-3">
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#1d4ed8]">
                    <BookOpen className="size-3.5" /> Knowledge Sources
                  </p>
                  <div className="mt-1.5">
                    {sources.map((k) => (
                      <button
                        key={k.title}
                        type="button"
                        onClick={() => (k.uri ? window.open(k.uri, "_blank", "noopener") : navigate("/knowledge-base"))}
                        className="group flex w-full items-center gap-2.5 rounded-lg px-1.5 py-2 text-left transition-colors hover:bg-white/70"
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-white text-[#475569]">
                          <FileText className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-semibold text-[#0f172a]">{k.title}</span>
                          <span className="block truncate text-[11px] text-[#64748b]">{k.uri ?? "Knowledge base"}</span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-[#93c5fd] transition-colors group-hover:text-[#2563eb]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "Details" && (
            <div className="px-5 py-4">
              {details.map((d) => (
                <div
                  key={d.label}
                  className="flex items-center justify-between gap-3 border-b border-[#eef1f6] py-2.5 text-[13px] last:border-b-0"
                >
                  <span className="font-medium text-[#64748b]">{d.label}</span>
                  <span className="truncate text-right font-medium text-[#0f172a]">{d.value}</span>
                </div>
              ))}
            </div>
          )}

          {tab === "Summary" && (
            <div className="space-y-3 px-5 py-4">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-[#0f172a]">
                <span className="flex size-7 items-center justify-center rounded-full bg-[#eef2ff] text-[#6366f1]">
                  {ticket.created_by === "ai" ? <Sparkles className="size-3.5" /> : <FileText className="size-3.5" />}
                </span>
                {ticket.created_by === "ai" ? "AI summary" : "Description"}
              </p>
              <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-[#475569]">
                {ticket.description || "No description was added."}
              </p>
            </div>
          )}
        </div>

        {/* Composer */}
        {tab === "Conversation" && conversationId && canManage && (
          <div className="border-t border-[#eef1f6] p-3.5">
            {conversationClosed ? (
              <p className="text-center text-[12px] text-[#94a3b8]">This conversation is resolved, so replies are closed.</p>
            ) : (
              <>
                <div className="flex items-end gap-2 rounded-[12px] border border-[#e2e8f0] bg-white px-3 py-2.5 transition-colors focus-within:border-[#c7d7f5] focus-within:ring-2 focus-within:ring-[#2563eb]/15">
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault()
                        void send()
                      }
                    }}
                    rows={1}
                    maxLength={4000}
                    placeholder="Reply to the customer..."
                    aria-label="Reply to customer"
                    className="max-h-24 min-h-[24px] w-full resize-none bg-transparent text-[13px] leading-relaxed text-[#0f172a] outline-none placeholder:text-[#94a3b8]"
                  />
                  <button
                    type="button"
                    onClick={() => void send()}
                    disabled={sending || !draft.trim()}
                    aria-label="Send message"
                    className="ml-1 flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#2563eb] text-white transition-colors hover:bg-[#1d4ed8] disabled:opacity-50"
                  >
                    {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-[#94a3b8]">Replying takes the conversation over from the AI.</p>
              </>
            )}
          </div>
        )}
      </Panel>
    </motion.div>
  )
}

/* ------------------------------ create dialog ------------------------------ */

function CreateTicketDialog({
  open,
  onOpenChange,
  members,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  members: Member[]
  onCreated: (ticket: Ticket) => void
}) {
  const { toast } = useToast()
  const [subject, setSubject] = useState("")
  const [description, setDescription] = useState("")
  const [priority, setPriority] = useState<TicketPriority>("medium")
  const [assignee, setAssignee] = useState("Unassigned")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (open) {
      setSubject("")
      setDescription("")
      setPriority("medium")
      setAssignee("Unassigned")
      setError("")
    }
  }, [open])

  const activeMembers = members.filter((m) => m.status === "active")

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!subject.trim()) {
      setError("Add a subject.")
      return
    }
    setSaving(true)
    setError("")
    try {
      const ticket = await createTicket({
        subject: subject.trim(),
        description: description.trim() || undefined,
        priority,
        assignee_user_id: activeMembers.find((m) => m.name === assignee)?.user_id,
      })
      toast({ title: `Ticket ${ticketCode(ticket)} created`, description: ticket.subject, variant: "success" })
      onCreated(ticket)
      onOpenChange(false)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const fieldCls =
    "w-full rounded-[10px] border border-[#e8ebf1] bg-white px-3 text-[13px] text-[#0f172a] outline-none focus:border-[#c7d7f5] focus:ring-2 focus:ring-[#2563eb]/15"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Create ticket" description="Track an issue your team needs to follow up on." className="max-w-md">
        <form onSubmit={(e) => void submit(e)} className="space-y-3.5">
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-medium text-[#475569]">Subject</span>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={200}
              autoFocus
              placeholder="e.g. Spindle overheating after two hours"
              className={cn(fieldCls, "h-10")}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-medium text-[#475569]">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              maxLength={10000}
              placeholder="What happened, and what has been tried so far?"
              className={cn(fieldCls, "resize-none py-2.5")}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="mb-1.5 block text-[12px] font-medium text-[#475569]">Priority</span>
              <SelectMenu
                value={priorityMeta[priority].label}
                options={PRIORITIES.map((p) => priorityMeta[p].label)}
                onChange={(label) => setPriority(PRIORITIES.find((p) => priorityMeta[p].label === label) ?? "medium")}
                className="h-10 w-full justify-between text-[12.5px]"
              />
            </div>
            <div>
              <span className="mb-1.5 block text-[12px] font-medium text-[#475569]">Assignee</span>
              <SelectMenu
                value={assignee}
                options={["Unassigned", ...activeMembers.map((m) => m.name)]}
                onChange={setAssignee}
                className="h-10 w-full justify-between text-[12.5px]"
              />
            </div>
          </div>
          {error && <p className="text-[12.5px] text-[#dc2626]">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="inline-flex h-9 items-center rounded-lg border border-[#e2e8f0] bg-white px-3.5 text-[13px] font-medium text-[#334155] hover:bg-[#f8fafc]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[13px] font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-60"
            >
              {saving && <Loader2 className="size-3.5 animate-spin" />}
              Create ticket
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

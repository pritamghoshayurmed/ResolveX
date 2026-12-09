import { useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import type { ComponentType } from "react"
import {
  Archive,
  CalendarDays,
  CheckCheck,
  EyeOff,
  FileText,
  Image as ImageIcon,
  ListFilter,
  Mail,
  MessageCircle,
  MoreVertical,
  Paperclip,
  Phone,
  Plus,
  Search,
  Send,
  Smile,
  Star,
  Tag,
  Ticket,
  Trash2,
  UserCheck,
  Zap,
} from "lucide-react"
import { SelectMenu } from "@/components/ui/select-menu"
import { Button } from "@/components/ui/button"
import { Panel } from "@/components/ui/panel"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown"
import type { CustomerDetail, ThreadMessage } from "@/data/conversationDetails"
import { useSupportData } from "@/hooks/use-support-data"
import { errorMessage } from "@/lib/api"
import {
  getConversation,
  listConversations,
  replyToConversation,
  resolveConversation,
  takeoverConversation,
} from "@/lib/support-api"
import type {
  Conversation as SupportConversation,
  ConversationDetail as SupportConversationDetail,
  Message as SupportMessage,
} from "@/lib/support-types"
import { formatRelativeTime, getInitials } from "@/lib/utils"
import { cn } from "@/lib/utils"
import { LogoMark } from "@/components/layout/Sidebar"
import type { Channel, Conversation, TicketStatus } from "@/types"

/* ---------------------------------- data ---------------------------------- */

const palette = [
  { bg: "#dbeafe", fg: "#2563eb" },
  { bg: "#ffedd5", fg: "#ea580c" },
  { bg: "#f3e8ff", fg: "#7c3aed" },
  { bg: "#dcfce7", fg: "#16a34a" },
  { bg: "#eee7fe", fg: "#6d28d9" },
  { bg: "#ffe4e6", fg: "#e11d48" },
  { bg: "#d1fae5", fg: "#059669" },
  { bg: "#fef9c3", fg: "#ca8a04" },
]

const statusTone: Record<TicketStatus, { label: string; className: string }> = {
  resolved: { label: "Resolved", className: "bg-[#ecfdf5] text-[#059669]" },
  in_progress: { label: "In Progress", className: "bg-[#fff7ed] text-[#c2410c]" },
  open: { label: "Open", className: "bg-[#fef2f2] text-[#dc2626]" },
  on_hold: { label: "On Hold", className: "bg-[#f1f5f9] text-[#64748b]" },
}

const channelMeta: Record<Channel, { label: string; icon: ComponentType<{ className?: string }> }> = {
  chat: { label: "Chat", icon: MessageCircle },
  voice: { label: "Voice Call", icon: Phone },
  whatsapp: { label: "WhatsApp", icon: WhatsAppIcon },
  email: { label: "Email", icon: Mail },
}

function minutesAgo(value: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000))
}

function conversationStatus(status: string): TicketStatus {
  if (status === "resolved" || status === "closed") return "resolved"
  if (status === "handed_off" || status === "pending") return "in_progress"
  if (status === "on_hold") return "on_hold"
  return "open"
}

function conversationChannel(channel: string): Channel {
  if (channel === "voice" || channel === "phone") return "voice"
  if (channel === "email") return "email"
  if (channel === "whatsapp") return "whatsapp"
  return "chat"
}

/** The contact's real name when they shared one; otherwise a stable short visitor label. */
function customerName(item: SupportConversationDetail | SupportConversation): string {
  const detailName = "contact" in item ? (item.contact?.name ?? item.contact?.email) : null
  const name = item.contact_name ?? detailName
  if (name) return name
  return `Visitor ${(item.contact_id ?? item.id).slice(0, 4).toUpperCase()}`
}

function toConversation(item: SupportConversationDetail | SupportConversation): Conversation {
  const subject = item.subject ?? ""
  return {
    tenantId: "live",
    id: item.id,
    customerName: customerName(item),
    customerContact: subject,
    channel: conversationChannel(item.channel),
    message: subject || `New ${conversationChannel(item.channel)} conversation`,
    agentId: item.assigned_user_id ?? "",
    status: conversationStatus(item.status),
    minutesAgo: minutesAgo(item.last_message_at),
    sentiment:
      item.sentiment === "positive" || item.sentiment === "negative" ? item.sentiment : "neutral",
  }
}

function messageCitations(message: SupportMessage): ThreadMessage["sources"] {
  const citations = Array.isArray(message.citations) ? message.citations : []
  const sources = citations
    .map((citation) => {
      const title =
        typeof citation.title === "string"
          ? citation.title
          : typeof citation.source_uri === "string"
            ? citation.source_uri
            : null
      if (!title) return null
      return {
        title,
        sub: typeof citation.source_uri === "string" ? citation.source_uri : "Knowledge base",
        kind: title.toLowerCase().endsWith(".pdf") ? ("pdf" as const) : ("doc" as const),
      }
    })
    .filter((source): source is NonNullable<typeof source> => source !== null)
  return sources.length > 0 ? sources : undefined
}

function toThreadMessage(message: SupportMessage): ThreadMessage {
  return {
    id: message.id,
    from: message.role === "user" ? "customer" : message.role === "human" ? "you" : "ai",
    text: message.content,
    time: new Date(message.created_at).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }),
    sources: messageCitations(message),
  }
}

function toCustomerDetail(item: SupportConversationDetail): CustomerDetail {
  const relatedKnowledge = item.messages
    .flatMap((message) => messageCitations(message) ?? [])
    .slice(0, 5)
    .map((source) => ({ ...source, kind: source.kind === "pdf" ? ("pdf" as const) : ("doc" as const) }))
  const name = customerName(item)
  return {
    name,
    initials: getInitials(name),
    email: item.contact?.email ?? "Not provided",
    phone: item.contact?.phone ?? "Not provided",
    company: item.subject ?? "Website",
    location: "Unknown",
    customerType: "Website visitor",
    totalConversations: 1,
    totalTickets: 0,
    customerSince: new Date(item.started_at).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    intent: item.intent ?? "General enquiry",
    sentiment:
      item.sentiment === "positive" || item.sentiment === "negative" ? item.sentiment : "neutral",
    language: "English",
    confidence: item.sentiment ? "tracked" : "not scored",
    relatedKnowledge,
  }
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12.04 2c-5.5 0-9.96 4.46-9.96 9.96 0 1.76.46 3.44 1.32 4.94L2 22l5.24-1.38a9.93 9.93 0 0 0 4.8 1.24c5.5 0 9.96-4.46 9.96-9.96S17.54 2 12.04 2Zm0 18.1c-1.52 0-3.02-.4-4.32-1.18l-.3-.18-3.12.82.84-3.04-.2-.32a8.05 8.05 0 0 1-1.24-4.24c0-4.46 3.62-8.1 8.06-8.1 4.46 0 8.08 3.64 8.08 8.1 0 4.46-3.64 8.14-7.8 8.14Zm4.44-6.06c-.24-.12-1.42-.7-1.64-.78-.22-.08-.38-.12-.54.12-.16.24-.62.78-.76.94-.14.16-.28.18-.52.06-.24-.12-1.02-.38-1.94-1.2-.72-.64-1.2-1.42-1.34-1.66-.14-.24-.02-.38.1-.5.1-.1.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.3-.74-1.78-.2-.46-.4-.4-.54-.4h-.46c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2 0 1.18.86 2.32.98 2.48.12.16 1.7 2.6 4.1 3.64.58.24 1.02.38 1.38.5.58.18 1.1.16 1.52.1.46-.08 1.42-.58 1.62-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28Z" />
    </svg>
  )
}

/* ---------------------------------- page ---------------------------------- */

type ListTab = "all" | "unresolved" | "mentions"

/** Inbox filter on last activity; undefined means no limit. */
const activityDays = {
  "All time": undefined,
  "Active today": 1,
  "Last 7 days": 7,
  "Last 30 days": 30,
  "Last 90 days": 90,
} as const
type ActivityRange = keyof typeof activityDays

export function Conversations() {
  const [tab, setTab] = useState<ListTab>("all")
  const [query, setQuery] = useState("")
  const [searchParams] = useSearchParams()
  const [activeId, setActiveId] = useState(searchParams.get("id") ?? "")

  // Deep links from notifications and search: /conversations?id=<conversation id>
  useEffect(() => {
    const id = searchParams.get("id")
    if (id) setActiveId(id)
  }, [searchParams])
  const [channel, setChannel] = useState("All Channels")
  const [status, setStatus] = useState("All Status")
  const [activity, setActivity] = useState<ActivityRange>("All time")
  const [draft, setDraft] = useState("")
  const [actionError, setActionError] = useState("")
  const [sending, setSending] = useState(false)
  const [extraMessages, setExtraMessages] = useState<Record<string, ThreadMessage[]>>({})

  const conversationData = useSupportData(`conversations:${activity}`, async (signal) => {
    const page = await listConversations({ per_page: 100, days: activityDays[activity] }, signal)
    return page.items.map(toConversation)
  })

  const conversations = conversationData.data ?? []
  const active = conversations.find((conversation) => conversation.id === activeId) ?? conversations[0]

  const detailData = useSupportData(`conversation:${active?.id ?? "none"}`, async (signal) => {
    if (!active) return null
    const conversation = await getConversation(active.id, signal)
    return {
      detail: toCustomerDetail(conversation),
      messages: conversation.messages.map(toThreadMessage),
    }
  })

  const thread = detailData.data
  const messages = [...(thread?.messages ?? []), ...(active ? (extraMessages[active.id] ?? []) : [])]

  useEffect(() => {
    setDraft("")
  }, [activeId])

  useEffect(() => {
    if (!activeId && conversations[0]) setActiveId(conversations[0].id)
  }, [activeId, conversations])

  const list = conversations
    .filter((c) => {
      if (tab === "unresolved") return c.status !== "resolved"
      if (tab === "mentions") return false
      return true
    })
    .filter((c) => {
      if (channel === "All Channels") return true
      if (channel === "Voice") return c.channel === "voice"
      if (channel === "WhatsApp") return c.channel === "whatsapp"
      if (channel === "Email") return c.channel === "email"
      if (channel === "Chat") return c.channel === "chat"
      return true
    })
    .filter((c) => status === "All Status" || statusTone[c.status].label === status)
    .filter(
      (c) =>
        query.trim() === "" ||
        `${c.customerName} ${c.message}`.toLowerCase().includes(query.trim().toLowerCase()),
    )

  const refreshConversation = () => {
    conversationData.reload()
    detailData.reload()
  }

  const send = async () => {
    const text = draft.trim()
    if (!text || !active) return
    setSending(true)
    setActionError("")
    try {
      const message = await replyToConversation(active.id, text)
      setExtraMessages((current) => ({
        ...current,
        [active.id]: [...(current[active.id] ?? []), toThreadMessage(message)],
      }))
      setDraft("")
      conversationData.reload()
    } catch (error) {
      setActionError(errorMessage(error))
    } finally {
      setSending(false)
    }
  }

  const takeOver = async () => {
    if (!active) return
    setActionError("")
    try {
      await takeoverConversation(active.id)
      refreshConversation()
    } catch (error) {
      setActionError(errorMessage(error))
    }
  }

  const resolve = async () => {
    if (!active) return
    setActionError("")
    try {
      await resolveConversation(active.id, "human")
      refreshConversation()
    } catch (error) {
      setActionError(errorMessage(error))
    }
  }

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0f172a]">
            Conversations
          </h1>
          <p className="mt-0.5 text-[13px] text-[#6b7280]">
            Manage all customer conversations across chat, calls and channels.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SelectMenu
            value={channel}
            options={["All Channels", "Chat", "Voice"]}
            onChange={setChannel}
            className="h-8 pr-2.5 pl-3 text-[12.5px]"
          />
          <SelectMenu
            value={status}
            options={["All Status", "Open", "In Progress", "Resolved", "On Hold"]}
            onChange={setStatus}
            className="h-8 pr-2.5 pl-3 text-[12.5px]"
          />
          <SelectMenu
            value={activity}
            options={Object.keys(activityDays)}
            onChange={(value) => setActivity(value as ActivityRange)}
            icon={<CalendarDays className="size-3.5 text-[#6b7280]" />}
            className="h-8 pr-2.5 pl-3 text-[12.5px]"
          />
          <Button asChild size="sm" className="h-8 rounded-lg bg-[#2563eb] px-3.5 text-[12.5px] font-medium hover:bg-[#1d4ed8]">
            <Link to="/tickets">
              <Plus className="size-3.5" /> New Ticket
            </Link>
          </Button>
        </div>
      </div>

      {actionError || conversationData.error ? (
        <div className="mb-4 rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13px] text-[#b91c1c]">
          {actionError || errorMessage(conversationData.error)}
        </div>
      ) : null}

      {/* Two-column workspace */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <ConversationList
          tab={tab}
          onTab={setTab}
          query={query}
          onQuery={setQuery}
          list={list}
          counts={{
            all: conversations.length,
            unresolved: conversations.filter((conversation) => conversation.status !== "resolved").length,
          }}
          activeId={active?.id ?? ""}
          onSelect={setActiveId}
        />

        <ChatPanel
          customerName={active?.customerName ?? "No conversation selected"}
          messages={messages}
          draft={draft}
          onDraft={setDraft}
          onSend={send}
          onTakeOver={takeOver}
          onResolve={resolve}
          sending={sending}
          loading={conversationData.loading || detailData.loading}
          hasConversation={Boolean(active)}
        />
      </div>
    </div>
  )
}

/* ------------------------------ conversation list ------------------------------ */

function ConversationList({
  tab,
  onTab,
  query,
  onQuery,
  list,
  counts,
  activeId,
  onSelect,
}: {
  tab: ListTab
  onTab: (t: ListTab) => void
  query: string
  onQuery: (v: string) => void
  list: Conversation[]
  counts: { all: number; unresolved: number }
  activeId: string
  onSelect: (id: string) => void
}) {
  const tabs: { key: ListTab; label: string; count: number }[] = [
    { key: "all", label: "All", count: counts.all },
    { key: "unresolved", label: "Unresolved", count: counts.unresolved },
    { key: "mentions", label: "Mentions", count: 0 },
  ]

  return (
    <Panel className="flex min-h-[540px] flex-col overflow-hidden lg:h-[calc(100dvh-168px)]">
      {/* Segmented Tabs */}
      <div className="flex items-center justify-between gap-2 border-b border-[#e5e7eb] bg-[#f8f9fa] px-3 py-2.5">
        <div className="inline-flex items-center rounded-lg border border-[#e5e7eb] bg-[#f3f4f6] p-0.5">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => onTab(t.key)}
              aria-selected={tab === t.key}
              role="tab"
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
                  tab === t.key
                    ? "bg-[#f3f4f6] text-[#0f172a]"
                    : "text-[#9ca3af]",
                )}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center gap-2 border-b border-[#f1f5f9] px-3 py-2.5">
        <div className="flex h-8.5 min-w-0 flex-1 items-center gap-2 rounded-lg border border-[#e5e7eb] bg-[#f8f9fa] px-2.5 transition-colors focus-within:border-[#2563eb] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#2563eb]/12">
          <Search className="size-3.5 shrink-0 text-[#9ca3af]" />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search customers or messages..."
            aria-label="Search conversations"
            className="w-full bg-transparent text-[12.5px] text-[#0f172a] outline-none placeholder:text-[#9ca3af]"
          />
        </div>
        <button
          aria-label="Filter conversations"
          className="flex size-8.5 shrink-0 items-center justify-center rounded-lg border border-[#e5e7eb] bg-white text-[#6b7280] transition-colors hover:bg-[#f9fafb]"
        >
          <ListFilter className="size-4" />
        </button>
      </div>

      {/* Items */}
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2.5 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        {list.length === 0 && (
          <p className="px-4 py-10 text-center text-[13px] text-[#94a3b8]">
            {counts.all === 0 ? "No conversations yet. Chat with the website widget to get started." : "No conversations match your filters."}
          </p>
        )}
        {list.map((c, i) => {
          const ch = channelMeta[c.channel]
          const st = statusTone[c.status]
          const color = palette[i % palette.length]
          const initials = c.customerName
            .split(" ")
            .map((p) => p[0])
            .slice(0, 2)
            .join("")
            .toUpperCase()
          const isActive = c.id === activeId
          return (
            <button
              key={c.id}
              onClick={() => onSelect(c.id)}
              className={cn(
                "flex w-full items-start gap-3 rounded-[12px] border px-3 py-3 text-left transition-colors duration-150",
                isActive
                  ? "border-[#dbeafe] bg-[#eef4ff]"
                  : "border-transparent hover:bg-[#f6f8fb]",
              )}
            >
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-full text-[12.5px] font-semibold"
                style={{ backgroundColor: color.bg, color: color.fg }}
              >
                {initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[13.5px] font-semibold text-[#0f172a]">
                    {c.customerName}
                  </span>
                  <span className="shrink-0 text-[11px] text-[#94a3b8]">
                    {formatRelativeTime(c.minutesAgo)}
                  </span>
                </span>
                <span className="mt-0.5 block truncate text-[12.5px] text-[#64748b]">
                  {c.message}
                </span>
                <span className="mt-2 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[12px] font-medium text-[#475569]">
                    <ch.icon
                      className={cn(
                        "size-3.5",
                        c.channel === "whatsapp" && "text-[#16a34a]",
                      )}
                    />
                    {ch.label}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-medium",
                      st.className,
                    )}
                  >
                    {st.label}
                  </span>
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </Panel>
  )
}

/* --------------------------------- chat panel --------------------------------- */

function ChatPanel({
  customerName,
  messages,
  draft,
  onDraft,
  onSend,
  onTakeOver,
  onResolve,
  sending,
  loading,
  hasConversation,
}: {
  customerName: string
  messages: ThreadMessage[]
  draft: string
  onDraft: (v: string) => void
  onSend: () => void
  onTakeOver: () => void
  onResolve: () => void
  sending: boolean
  loading: boolean
  hasConversation: boolean
}) {
  const [chatTab, setChatTab] = useState("Conversation")
  const [composerTab, setComposerTab] = useState("Reply")
  const [starred, setStarred] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const last = messages[messages.length - 1]

  useEffect(() => {
    if (last?.from === "you") {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
    }
  }, [last?.id, last?.from])

  const initials = customerName
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()

  const chatTabs = ["Conversation", "Customer Info", "Tickets", "Notes", "Activity"]

  return (
    <Panel className="flex min-h-[540px] flex-col overflow-hidden lg:h-[calc(100dvh-168px)]">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-[#e8ebf1] px-4 py-3.5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#2563eb] text-[12.5px] font-semibold text-white">
          {initials}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[14.5px] font-semibold text-[#0f172a]">
            {customerName}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#16a34a]">
            <span className="size-1.5 rounded-full bg-[#22c55e]" /> Online
          </span>
        </span>
        <span className="ml-auto flex items-center gap-1">
          <button
            onClick={() => setStarred((s) => !s)}
            aria-label={starred ? "Unstar conversation" : "Star conversation"}
            className="flex size-8.5 items-center justify-center rounded-lg text-[#94a3b8] transition-colors hover:bg-[#f1f5f9] hover:text-[#475569]"
          >
            <Star
              className={cn("size-[17px]", starred && "fill-[#f59e0b] text-[#f59e0b]")}
              strokeWidth={1.9}
            />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Conversation options"
              className="flex size-8.5 items-center justify-center rounded-lg text-[#94a3b8] transition-colors hover:bg-[#f1f5f9] hover:text-[#475569] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]/40"
            >
              <MoreVertical className="size-[17px]" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem disabled={!hasConversation} onSelect={onTakeOver}>
                <UserCheck className="size-4 text-[#94a3b8]" /> Take over conversation
              </DropdownMenuItem>
              <DropdownMenuItem disabled>
                <Tag className="size-4 text-[#94a3b8]" /> Add tags
              </DropdownMenuItem>
              <DropdownMenuItem disabled>
                <EyeOff className="size-4 text-[#94a3b8]" /> Mark as unread
              </DropdownMenuItem>
              <DropdownMenuItem disabled>
                <Archive className="size-4 text-[#94a3b8]" /> Archive
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={!hasConversation}
                onSelect={onResolve}
                className="text-[#dc2626] data-[highlighted]:bg-[#fef2f2] data-[highlighted]:text-[#dc2626]"
              >
                <Trash2 className="size-4" /> Close conversation
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-5 border-b border-[#e8ebf1] px-4">
        {chatTabs.map((t) => (
          <button
            key={t}
            onClick={() => setChatTab(t)}
            className={cn(
              "relative pb-3 pt-3.5 text-[13px] font-medium transition-colors",
              "after:absolute after:inset-x-0 after:bottom-[-1px] after:h-[2.5px] after:rounded-full after:bg-[#2563eb] after:transition-opacity",
              chatTab === t
                ? "text-[#2563eb] after:opacity-100"
                : "text-[#64748b] after:opacity-0 hover:text-[#0f172a]",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Body */}
      {chatTab !== "Conversation" ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 text-[13px] text-[#94a3b8]">
          {chatTab === "Customer Info" && (
            <p className="text-center">Customer info is shown in the details panel.</p>
          )}
          {chatTab === "Tickets" && (
            <div className="flex items-center justify-center gap-2 py-8 text-[#64748b]">
              <Ticket className="size-4" /> Ticketing is not enabled for this workspace.
            </div>
          )}
          {chatTab === "Notes" && (
            <p className="text-center">No internal notes yet. Add one from the composer.</p>
          )}
          {chatTab === "Activity" && (
            <p className="text-center">No recent activity for this conversation.</p>
          )}
        </div>
      ) : (
        <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {loading && messages.length === 0 && (
            <p className="py-10 text-center text-[13px] text-[#94a3b8]">Loading conversation...</p>
          )}
          {!loading && hasConversation && messages.length === 0 && (
            <p className="py-10 text-center text-[13px] text-[#94a3b8]">No messages in this conversation yet.</p>
          )}
          {messages.map((m) => {
            if (m.from === "customer") {
              return (
                <div key={m.id} className="flex items-start gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#eef2f7] text-[11px] font-semibold text-[#475569]">
                    {initials}
                  </span>
                  <span className="min-w-0">
                    <span className="max-w-[520px] rounded-2xl rounded-tl-md bg-[#f1f4f9] px-4 py-2.5 text-[13.5px] leading-relaxed text-[#0f172a]">
                      {m.text}
                    </span>
                    <span className="mt-1.5 flex items-center gap-2 pl-0.5 text-[11px] text-[#94a3b8]">
                      {m.time}
                      <span className="flex items-center gap-1">
                        <MessageCircle className="size-3" /> Chat
                      </span>
                    </span>
                  </span>
                </div>
              )
            }

            return (
              <div key={m.id} className="flex items-start justify-end gap-2.5">
                <span className="flex max-w-[560px] flex-col items-end">
                  <span
                    className={cn(
                      "rounded-2xl rounded-tr-md px-4 py-2.5 text-[13.5px] leading-relaxed text-white",
                      m.from === "ai"
                        ? "bg-[#3f7cf6]"
                        : "bg-[#2563eb]",
                    )}
                  >
                    {m.text}
                    {m.sources && (
                      <span className="mt-2.5 block">
                        <span className="block text-[10.5px] font-medium text-white/70">
                          Sources ({m.sources.length})
                        </span>
                        <span className="mt-1.5 flex flex-wrap gap-1.5">
                          {m.sources.map((s) => (
                            <span
                              key={s.title}
                              className="flex items-center gap-1.5 rounded-lg bg-white/12 px-2 py-1.5 text-left"
                            >
                              {s.kind === "pdf" ? (
                                <span className="flex size-6 shrink-0 items-center justify-center rounded bg-white text-[8px] font-bold text-[#dc2626]">
                                  PDF
                                </span>
                              ) : (
                                <FileText className="size-3.5 shrink-0 text-white/85" />
                              )}
                              <span className="min-w-0">
                                <span className="block max-w-[140px] truncate text-[11px] font-medium text-white">
                                  {s.title}
                                </span>
                                <span className="block truncate text-[10px] text-white/65">
                                  {s.sub}
                                </span>
                              </span>
                            </span>
                          ))}
                        </span>
                      </span>
                    )}
                  </span>
                  <span className="mt-1.5 flex items-center gap-1 pr-0.5 text-[11px] text-[#94a3b8]">
                    {m.time}
                    {m.from === "ai" && <CheckCheck className="size-3.5 text-[#3b82f6]" />}
                  </span>
                </span>
                {m.from === "ai" ? (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_0_0_1px_#e8ebf1]">
                    <LogoMark className="size-5" />
                  </span>
                ) : (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#2563eb] text-[11px] font-semibold text-white">
                    PG
                  </span>
                )}
              </div>
            )
          })}

          {/* AI typing indicator */}
          <div className="flex items-end justify-end gap-2.5">
            <span className="flex h-8 items-center gap-1.5 rounded-full bg-[#eef2f7] px-3.5">
              <TypingDot delay="0s" />
              <TypingDot delay="0.15s" />
              <TypingDot delay="0.3s" />
            </span>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_0_0_1px_#e8ebf1]">
              <LogoMark className="size-5" />
            </span>
          </div>
        </div>
      )}

      {/* Composer */}
      <div className="border-t border-[#e8ebf1]">
        <div className="flex items-center gap-5 px-4 pt-1">
          {["Reply", "Internal Note", "Create Ticket"].map((t) => (
            <button
              key={t}
              onClick={() => setComposerTab(t)}
              className={cn(
                "relative pb-2 pt-2.5 text-[12.5px] font-medium transition-colors",
                "after:absolute after:inset-x-0 after:bottom-[-1px] after:h-[2.5px] after:rounded-full after:bg-[#2563eb] after:transition-opacity",
                composerTab === t
                  ? "text-[#2563eb] after:opacity-100"
                  : "text-[#64748b] after:opacity-0 hover:text-[#0f172a]",
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="px-4 pb-3.5 pt-1.5">
          <textarea
            value={draft}
            onChange={(e) => onDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                onSend()
              }
            }}
            rows={2}
            disabled={!hasConversation || sending}
            aria-label={composerTab}
            placeholder={
              !hasConversation
                ? "Select a conversation to reply"
                : composerTab === "Reply"
                  ? "Type a message..."
                  : composerTab === "Internal Note"
                    ? "Add an internal note..."
                    : "Describe the ticket..."
            }
            className="min-h-[56px] w-full resize-none rounded-lg text-[13.5px] leading-relaxed text-[#0f172a] outline-none placeholder:text-[#94a3b8] disabled:cursor-not-allowed disabled:opacity-60"
          />
          <div className="flex flex-wrap items-center gap-1">
            {[Paperclip, Smile, ImageIcon, Zap].map((Icon, i) => (
              <button
                key={i}
                type="button"
                disabled
                title="Attachments, emoji and quick replies aren't available yet"
                aria-label={["Attach file", "Insert emoji", "Attach image", "Quick replies"][i]}
                className="flex size-8 items-center justify-center rounded-lg text-[#94a3b8] transition-colors hover:bg-[#f1f5f9] hover:text-[#475569] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
              >
                <Icon className="size-4" />
              </button>
            ))}
            <span className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                disabled
                title="Scheduled sending isn't available yet"
                aria-label="Send later"
                className="flex size-8 items-center justify-center rounded-lg text-[#94a3b8] transition-colors hover:bg-[#f1f5f9] hover:text-[#475569] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
              >
                <ClockIcon />
              </button>
              <Button
                className="h-8.5 rounded-lg px-4 text-[13px]"
                onClick={onSend}
                disabled={!hasConversation || sending || !draft.trim()}
              >
                {sending ? "Sending..." : "Send"} <Send className="size-3.5" />
              </Button>
            </span>
          </div>
        </div>
      </div>
    </Panel>
  )
}

function TypingDot({ delay }: { delay: string }) {
  return (
    <span
      className="size-1.5 animate-bounce rounded-full bg-[#94a3b8]"
      style={{ animationDelay: delay }}
    />
  )
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 7.5V12l3 1.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 3v2M19 12h2M19.4 5.6l-1.4 1.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
    </svg>
  )
}

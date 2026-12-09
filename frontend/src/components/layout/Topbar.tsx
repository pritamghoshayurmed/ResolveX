import { useCallback, useEffect, useRef, useState } from "react"
import {
  Bell,
  FileText,
  Loader2,
  MessageCircle,
  PanelLeft,
  PanelLeftClose,
  Phone,
  Search,
  Ticket,
  UserCircle,
} from "lucide-react"
import { useLocation, useNavigate } from "react-router-dom"
import { AnimatePresence, motion } from "framer-motion"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown"
import { useAuth } from "@/auth/AuthProvider"
import { listNotifications, markNotificationsRead } from "@/lib/api"
import type { AppNotification } from "@/lib/api-types"
import { listConversations, listTickets } from "@/lib/support-api"
import type { Conversation, Ticket as SupportTicket } from "@/lib/support-types"
import { cn, formatTimestamp } from "@/lib/utils"

const NOTIFICATION_POLL_MS = 30_000

interface SearchResults {
  conversations: Conversation[]
  tickets: SupportTicket[]
}

const routeTitles: Record<string, string> = {
  "/dashboard": "Overview",
  "/conversations": "Conversations",
  "/calls": "Calls",
  "/tickets": "Tickets",
  "/knowledge-base": "Knowledge Base",
  "/voice-agent": "Voice Agent",
  "/chat-agent": "Chat Agent",
  "/ai-agents": "Agent Builder",
  "/integrations": "Integrations",
  "/team": "Team",
  "/settings": "Settings",
}

export function Topbar({
  onMenu,
  sidebarCollapsed = false,
  onToggleSidebar,
}: {
  onMenu: () => void
  sidebarCollapsed?: boolean
  onToggleSidebar?: () => void
}) {
  const { organization, can } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [query, setQuery] = useState("")
  const [kOpen, setKOpen] = useState(false)

  const pageTitle =
    Object.entries(routeTitles).find(([prefix]) => pathname.startsWith(prefix))?.[1] ??
    "Overview"

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        document.getElementById("global-search")?.focus()
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [])

  useEffect(() => {
    setKOpen(query.trim().length > 0)
  }, [query])

  /* ----------------------------------------------------------- search */

  const canSearch = can("conversations:read")
  const [results, setResults] = useState<SearchResults>({ conversations: [], tickets: [] })
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    const q = query.trim()
    if (!q || !canSearch) {
      setResults({ conversations: [], tickets: [] })
      return
    }
    const controller = new AbortController()
    setSearching(true)
    const timer = window.setTimeout(() => {
      Promise.all([
        listConversations({ q, per_page: 5 }, controller.signal).then((r) => r.items),
        listTickets({ q, per_page: 5 }, controller.signal).then((r) => r.items),
      ])
        .then(([conversations, tickets]) => setResults({ conversations, tickets }))
        .catch(() => {
          if (!controller.signal.aborted) setResults({ conversations: [], tickets: [] })
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false)
        })
    }, 250)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [query, canSearch])

  const hasResults = results.conversations.length + results.tickets.length > 0

  const go = (path: string) => {
    setQuery("")
    navigate(path)
  }

  /* ----------------------------------------------------- notifications */

  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [unread, setUnread] = useState(0)
  const [notificationsError, setNotificationsError] = useState(false)
  const loadingRef = useRef(false)

  const loadNotifications = useCallback(async () => {
    if (loadingRef.current) return
    loadingRef.current = true
    try {
      const data = await listNotifications(15)
      setNotifications(data.items)
      setUnread(data.unread_count)
      setNotificationsError(false)
    } catch {
      setNotificationsError(true)
    } finally {
      loadingRef.current = false
    }
  }, [])

  useEffect(() => {
    void loadNotifications()
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadNotifications()
    }, NOTIFICATION_POLL_MS)
    return () => window.clearInterval(timer)
  }, [loadNotifications, organization.id])

  const onNotificationsOpen = (open: boolean) => {
    if (open) {
      void loadNotifications()
    } else if (unread > 0) {
      // Everything that was visible has now been seen.
      setUnread(0)
      setNotifications((items) => items.map((n) => ({ ...n, read: true })))
      void markNotificationsRead().catch(() => undefined)
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-[54px] shrink-0 items-center justify-between gap-4 border-b border-[#e5e7eb] bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          onClick={onMenu}
          aria-label="Open menu"
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-[#4b5563] hover:bg-[#f3f4f6] lg:hidden"
        >
          <PanelLeft className="size-[17px]" strokeWidth={1.85} />
        </button>

        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden size-8 shrink-0 items-center justify-center rounded-lg text-[#6b7280] transition-colors hover:bg-[#f3f4f6] hover:text-[#0f172a] lg:flex"
          >
            {sidebarCollapsed ? (
              <PanelLeft className="size-[17px]" strokeWidth={1.85} />
            ) : (
              <PanelLeftClose className="size-[17px]" strokeWidth={1.85} />
            )}
          </button>
        )}

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px]">
          <span className="truncate font-medium text-[#6b7280]">{organization.name}</span>
          <span className="text-[#d1d5db]">/</span>
          <span className="truncate font-medium text-[#0f172a]">{pageTitle}</span>
        </nav>
      </div>

      <div className="flex items-center gap-2.5">
        {/* Compact search */}
        <div className="relative w-52 sm:w-64">
          <div
            className={cn(
              "flex h-8.5 items-center gap-2 rounded-lg border px-3 transition-all duration-150",
              query
                ? "border-[#2563eb] bg-white ring-2 ring-[#2563eb]/12"
                : "border-[#e5e7eb] bg-[#f8f9fa] hover:border-[#d1d5db] hover:bg-white",
            )}
          >
            <Search className="size-3.5 shrink-0 text-[#9ca3af]" />
            <input
              id="global-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              aria-label="Search"
              className="w-full bg-transparent text-[12.5px] text-[#0f172a] outline-none placeholder:text-[#9ca3af]"
            />
            <kbd className="hidden shrink-0 items-center rounded bg-white px-1.5 py-0.5 text-[10px] font-medium leading-none text-[#6b7280] shadow-[0_1px_1px_rgba(0,0,0,0.06)] ring-1 ring-[#e5e7eb] sm:flex">
              Ctrl K
            </kbd>
          </div>

          <AnimatePresence>
            {kOpen && (hasResults || searching || canSearch) && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-10.5 z-50 w-80 overflow-hidden rounded-xl border border-[#e5e7eb] bg-white shadow-[0_12px_32px_-8px_rgba(15,23,42,0.16)]"
                role="listbox"
              >
                {!hasResults && (
                  <p className="flex items-center gap-2 px-3.5 py-3 text-[12.5px] text-[#6b7280]">
                    {searching ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" /> Searching…
                      </>
                    ) : canSearch ? (
                      "No conversations or tickets match."
                    ) : (
                      "You don't have access to search support data."
                    )}
                  </p>
                )}
                {results.conversations.length > 0 && (
                  <p className="px-3.5 pb-1.5 pt-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#9ca3af]">
                    Conversations
                  </p>
                )}
                {results.conversations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="flex w-full items-center gap-3 px-3.5 py-2 text-left hover:bg-[#f8f9fa]"
                    onClick={() => go(`/conversations?id=${c.id}`)}
                  >
                    <MessageCircle className="size-3.5 shrink-0 text-[#9ca3af]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-[#0f172a]">
                        {c.contact_name || "Website visitor"}
                      </span>
                      <span className="block truncate text-[12px] text-[#6b7280]">
                        {c.subject || "No subject yet"}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] text-[#9ca3af]">
                      {formatTimestamp(c.last_message_at)}
                    </span>
                  </button>
                ))}
                {results.tickets.length > 0 && (
                  <p className="px-3.5 pb-1.5 pt-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#9ca3af]">
                    Tickets
                  </p>
                )}
                {results.tickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className="flex w-full items-center gap-3 px-3.5 py-2 text-left hover:bg-[#f8f9fa]"
                    onClick={() => go(`/tickets?id=${t.id}`)}
                  >
                    <Ticket className="size-3.5 shrink-0 text-[#9ca3af]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-[#0f172a]">
                        #TK-{t.number} · {t.subject}
                      </span>
                      <span className="block truncate text-[12px] capitalize text-[#6b7280]">
                        {t.status} · {t.priority} priority
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] text-[#9ca3af]">
                      {formatTimestamp(t.updated_at)}
                    </span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Notifications */}
        <DropdownMenu onOpenChange={onNotificationsOpen}>
          <DropdownMenuTrigger
            aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
            className="relative flex size-8 items-center justify-center rounded-lg text-[#4b5563] transition-colors hover:bg-[#f3f4f6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]/40"
          >
            <Bell className="size-[16px]" strokeWidth={1.9} />
            {unread > 0 && (
              <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-[#2563eb] ring-2 ring-white" />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-80 p-0">
            <div className="flex items-center justify-between px-4 pb-2 pt-3">
              <span className="text-[13.5px] font-semibold text-[#0f172a]">
                Notifications
              </span>
              {unread > 0 && (
                <span className="rounded-full bg-[#eff6ff] px-2 py-0.5 text-[11px] font-semibold text-[#2563eb]">
                  {unread} new
                </span>
              )}
            </div>
            <DropdownMenuSeparator className="my-0" />
            {notifications.length === 0 && (
              <p className="px-4 py-6 text-center text-[12.5px] text-[#6b7280]">
                {notificationsError
                  ? "Notifications could not be loaded."
                  : "You're all caught up. New tickets, handoffs and team activity appear here."}
              </p>
            )}
            {notifications.map((n) => (
              <DropdownMenuItem
                key={n.id}
                className="items-start gap-3 py-2.5"
                onSelect={() => {
                  if (n.link) navigate(n.link)
                }}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full",
                    n.category === "call" && "bg-[#ecfdf5] text-[#059669]",
                    n.category === "ticket" && "bg-[#eff6ff] text-[#2563eb]",
                    n.category === "conversation" && "bg-[#fef2f2] text-[#dc2626]",
                    n.category === "document" && "bg-[#faf5ff] text-[#7c3aed]",
                    n.category === "team" && "bg-[#fff7ed] text-[#c2410c]",
                  )}
                >
                  {n.category === "call" && <Phone className="size-3.5" />}
                  {n.category === "ticket" && <Ticket className="size-3.5" />}
                  {n.category === "conversation" && <MessageCircle className="size-3.5" />}
                  {n.category === "document" && <FileText className="size-3.5" />}
                  {n.category === "team" && <UserCircle className="size-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12.5px] font-medium text-[#0f172a]">
                      {n.title}
                    </span>
                    <span className="shrink-0 text-[11px] text-[#9ca3af]">
                      {formatTimestamp(n.created_at)}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-[12px] text-[#6b7280]">
                    {n.detail}
                  </span>
                </span>
                {!n.read && (
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#2563eb]" />
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}

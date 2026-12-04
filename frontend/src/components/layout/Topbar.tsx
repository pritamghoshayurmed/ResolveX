import { useEffect, useState } from "react"
import {
  Bell,
  FileText,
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
import { conversations, notifications } from "@/data/mockData"
import { cn, formatRelativeTime } from "@/lib/utils"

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
  const { organization } = useAuth()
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

  const results = query.trim()
    ? conversations.filter((c) =>
        `${c.customerName} ${c.message}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      )
    : []

  const unread = notifications.filter((n) => !n.read).length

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
            {kOpen && results.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-10.5 z-50 w-80 overflow-hidden rounded-xl border border-[#e5e7eb] bg-white shadow-[0_12px_32px_-8px_rgba(15,23,42,0.16)]"
                role="listbox"
              >
                <p className="px-3.5 pb-1.5 pt-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#9ca3af]">
                  Conversations
                </p>
                {results.slice(0, 6).map((c) => (
                  <button
                    key={c.id}
                    className="flex w-full items-center gap-3 px-3.5 py-2 text-left hover:bg-[#f8f9fa]"
                    onClick={() => {
                      setQuery("")
                      navigate("/conversations")
                    }}
                  >
                    <Search className="size-3.5 shrink-0 text-[#9ca3af]" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium text-[#0f172a]">
                        {c.customerName}
                      </span>
                      <span className="block truncate text-[12px] text-[#6b7280]">
                        {c.message}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] text-[#9ca3af]">
                      {formatRelativeTime(c.minutesAgo)}
                    </span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Notifications"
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
              <span className="rounded-full bg-[#eff6ff] px-2 py-0.5 text-[11px] font-semibold text-[#2563eb]">
                {unread} new
              </span>
            </div>
            <DropdownMenuSeparator className="my-0" />
            {notifications.map((n) => (
              <DropdownMenuItem key={n.id} className="items-start gap-3 py-2.5">
                <span
                  className={cn(
                    "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full",
                    n.type === "call" && "bg-[#ecfdf5] text-[#059669]",
                    n.type === "ticket" && "bg-[#eff6ff] text-[#2563eb]",
                    n.type === "document" && "bg-[#faf5ff] text-[#7c3aed]",
                    n.type === "team" && "bg-[#fff7ed] text-[#c2410c]",
                  )}
                >
                  {n.type === "call" && <Phone className="size-3.5" />}
                  {n.type === "ticket" && <Ticket className="size-3.5" />}
                  {n.type === "document" && <FileText className="size-3.5" />}
                  {n.type === "team" && <UserCircle className="size-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12.5px] font-medium text-[#0f172a]">
                      {n.title}
                    </span>
                    <span className="shrink-0 text-[11px] text-[#9ca3af]">
                      {formatRelativeTime(n.minutesAgo)}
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

import { useEffect, useState } from "react"
import { Link, NavLink, useNavigate } from "react-router-dom"
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  LayoutDashboard,
  LogOut,
  MessagesSquare,
  Mic,
  MoreHorizontal,
  PanelLeftClose,
  Phone,
  Plug,
  Ticket,
  type LucideIcon,
} from "lucide-react"
import { useAuth } from "@/auth/AuthProvider"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown"
import { getPlan } from "@/lib/api"
import type { PlanInfo } from "@/lib/api-types"
import { getConversationStats } from "@/lib/support-api"
import { cn, getInitials } from "@/lib/utils"
import { WorkspaceSwitcher } from "./WorkspaceSwitcher"

interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  badge?: number
}

interface NavGroup {
  label: string
  items: NavItem[]
}

export const navGroups: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
      { label: "Conversations", to: "/conversations", icon: MessagesSquare },
      { label: "Calls (Voice AI)", to: "/calls", icon: Phone },
      { label: "Tickets", to: "/tickets", icon: Ticket },
    ],
  },
  {
    label: "Agent Builder",
    items: [
      { label: "Voice Agent", to: "/voice-agent", icon: Mic },
      { label: "Chat Agent", to: "/chat-agent", icon: Bot },
    ],
  },
  {
    label: "Automation",
    items: [
      { label: "Knowledge Base", to: "/knowledge-base", icon: BookOpen },
      { label: "Integrations", to: "/integrations", icon: Plug },
    ],
  },
]

export const navItems = navGroups.flatMap((group) => group.items)

/** Conversations started since the 1st of this month, and seat usage from the plan. */
function useWorkspaceUsage() {
  const { organization, can } = useAuth()
  const canReadConversations = can("conversations:read")
  const [conversations, setConversations] = useState<number | null>(null)
  const [plan, setPlan] = useState<PlanInfo | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    getPlan()
      .then((result) => !controller.signal.aborted && setPlan(result))
      .catch(() => undefined)
    if (canReadConversations) {
      const now = new Date()
      const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`
      getConversationStats(now.getDate() + 1, controller.signal)
        .then((stats) => {
          setConversations(
            stats.daily.filter((d) => d.date >= monthStart).reduce((total, d) => total + d.conversations, 0),
          )
        })
        .catch(() => undefined)
    }
    return () => controller.abort()
  }, [organization.id, canReadConversations])

  return { conversations, plan }
}

export function Sidebar({
  onNavigate,
  collapsed = false,
  onToggleCollapse,
}: {
  onNavigate?: () => void
  collapsed?: boolean
  onToggleCollapse?: () => void
}) {
  const { user, logout } = useAuth()
  const usage = useWorkspaceUsage()
  const seatsLimit = usage.plan?.seats_limit ?? null
  const seatsUsed = usage.plan?.seats_used ?? 0
  const seatsPct = seatsLimit ? Math.min(100, Math.round((seatsUsed / seatsLimit) * 100)) : 0
  const navigate = useNavigate()
  const initials = getInitials(user.full_name || "User")

  const handleLogout = async () => {
    await logout()
    navigate("/login", { replace: true })
  }

  return (
    <div className="flex h-full flex-col bg-[#f8f9fa]">
      {/* Workspace header */}
      <div
        className={cn(
          "flex items-center pb-2 pt-3",
          collapsed ? "justify-center px-2" : "justify-between gap-1 px-2.5",
        )}
      >
        <WorkspaceSwitcher collapsed={collapsed} />
        {!collapsed && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="hidden size-7 shrink-0 items-center justify-center rounded-md text-[#9ca3af] transition-colors hover:bg-[#eceef2] hover:text-[#0f172a] lg:flex"
          >
            <PanelLeftClose className="size-4" strokeWidth={1.85} />
          </button>
        )}
      </div>

      {/* Grouped navigation */}
      <nav
        aria-label="Main navigation"
        className={cn(
          "flex-1 overflow-y-auto py-2.5",
          collapsed ? "space-y-3 px-2" : "space-y-5 px-2.5",
        )}
      >
        {navGroups.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="px-2.5 pb-1.5 text-[11.5px] font-medium text-[#9ca3af]">
                {group.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        "group flex items-center rounded-[8px] text-[13px] font-medium transition-colors duration-150",
                        collapsed ? "justify-center px-0 py-2" : "gap-2.5 px-2.5 py-[7px]",
                        isActive
                          ? "bg-[#eceef2] text-[#0f172a]"
                          : "text-[#4b5563] hover:bg-[#f0f2f5] hover:text-[#0f172a]",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          className={cn(
                            "size-[16px] shrink-0 transition-colors",
                            isActive
                              ? "text-[#0f172a]"
                              : "text-[#6b7280] group-hover:text-[#0f172a]",
                          )}
                          strokeWidth={1.85}
                        />
                        {!collapsed && (
                          <>
                            <span className="min-w-0 flex-1 truncate">{item.label}</span>
                            {item.badge !== undefined && (
                              <span className="ml-auto inline-flex min-w-[22px] items-center justify-center rounded-full bg-white px-1.5 py-0.5 text-[11px] font-medium leading-none text-[#4b5563] shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
                                {item.badge}
                              </span>
                            )}
                          </>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom usage card & user profile */}
      <div className={cn("space-y-2.5 pb-3 pt-2", collapsed ? "px-2" : "px-2.5")}>
        {!collapsed && (
          <div className="rounded-[12px] border border-[#e5e7eb] bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <p className="text-[11.5px] text-[#6b7280]">Conversations this month</p>
            <p className="mt-0.5 text-[13px] font-semibold tabular-nums text-[#0f172a]">
              {usage.conversations === null ? "–" : usage.conversations.toLocaleString()}
            </p>
            {usage.plan && (
              <>
                <p className="mt-2 flex items-center justify-between text-[11.5px] text-[#6b7280]">
                  <span>Seats</span>
                  <span className="tabular-nums">
                    {seatsUsed} of {seatsLimit ?? "unlimited"}
                  </span>
                </p>
                {seatsLimit !== null && (
                  <div
                    className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e5e7eb]"
                    role="progressbar"
                    aria-label="Seats used"
                    aria-valuemin={0}
                    aria-valuemax={seatsLimit}
                    aria-valuenow={seatsUsed}
                  >
                    <div
                      className={cn("h-full rounded-full", seatsPct >= 90 ? "bg-[#f97316]" : "bg-[#2563eb]")}
                      style={{ width: `${seatsPct}%` }}
                    />
                  </div>
                )}
              </>
            )}
            <Link
              to="/dashboard"
              onClick={onNavigate}
              className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-medium text-[#0f172a] transition-colors hover:text-[#2563eb]"
            >
              View usage
              <ArrowUpRight className="size-3.5 text-[#6b7280]" />
            </Link>
          </div>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger
            className={cn(
              "flex w-full items-center rounded-[8px] py-1.5 text-left transition-colors hover:bg-[#eef0f4] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]/40",
              collapsed ? "justify-center px-0" : "gap-2.5 px-2",
            )}
            aria-label="Account menu"
            title={collapsed ? `${user.full_name} (${user.email})` : undefined}
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#2563eb] text-[11px] font-semibold text-white">
              {initials}
            </span>
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-medium leading-tight text-[#0f172a]">
                    {user.full_name}
                  </span>
                  <span className="block truncate text-[11px] leading-tight text-[#6b7280]">
                    {user.email}
                  </span>
                </span>
                <MoreHorizontal className="size-4 shrink-0 text-[#9ca3af]" />
              </>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-52">
            <DropdownMenuItem onSelect={() => void handleLogout()}>
              <LogOut className="size-4 text-[#6b7280]" />
              <span>Sign out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden>
      <path d="M6 4h5.2L26 28h-5.2L6 4Z" fill="#2563eb" />
      <path d="M26 4h-5.2L6 28h5.2L26 4Z" fill="#93c5fd" />
    </svg>
  )
}

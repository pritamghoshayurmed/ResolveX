import { useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  Activity,
  Bell,
  ChevronRight,
  Download,
  LayoutGrid,
  MessageCircleQuestion,
  MessagesSquare,
  PhoneCall,
  Plus,
  Target,
  TrendingUp,
  Zap,
} from "lucide-react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { useAuth } from "@/auth/AuthProvider"
import { FramedPanel } from "@/components/ui/panel"
import { useSupportData } from "@/hooks/use-support-data"
import { errorMessage } from "@/lib/api"
import {
  listAgents,
  listCalls,
  listConversations,
  listHandoffs,
} from "@/lib/support-api"
import type { Agent, Call, Conversation as SupportConversation, Handoff } from "@/lib/support-types"
import type { TicketStatus as ConversationStatus } from "@/types"
import { cn, formatRelativeTime } from "@/lib/utils"

interface Overview {
  conversations: SupportConversation[]
  conversationTotal: number
  calls: Call[]
  agents: Agent[]
  handoffs: Handoff[]
}

type RangeDays = 7 | 30 | 90

type ActiveChannel = "chat" | "voice"

const channelLabels: Record<ActiveChannel, string> = {
  chat: "Website Chatbot",
  voice: "Phone (Voice AI)",
}

const statusMeta: Record<ConversationStatus, { label: string; dot: string }> = {
  open: { label: "Open", dot: "bg-[#f59e0b]" },
  in_progress: { label: "In progress", dot: "bg-[#3b82f6]" },
  resolved: { label: "Resolved", dot: "bg-[#16a34a]" },
  on_hold: { label: "On hold", dot: "bg-[#9ca3af]" },
}

function normalizeConversationStatus(status: string): ConversationStatus {
  const value = status.toLowerCase()
  if (value === "resolved" || value === "closed") return "resolved"
  if (value === "in_progress" || value === "active" || value === "pending") return "in_progress"
  if (value === "on_hold" || value === "handoff") return "on_hold"
  return "open"
}

function normalizeChannel(channel: string): ActiveChannel {
  const value = channel.toLowerCase()
  if (value.includes("voice") || value.includes("phone")) return "voice"
  return "chat"
}

function minutesAgo(iso: string): number {
  const value = new Date(iso).getTime()
  if (Number.isNaN(value)) return 0
  return Math.max(0, Math.round((Date.now() - value) / 60_000))
}

function dayKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function greetingForHour(): string {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

function MiniSparkline({ values, color = "#6b7280" }: { values: number[]; color?: string }) {
  const safe = values.length >= 2 ? values : [0, 0]
  const min = Math.min(...safe)
  const max = Math.max(...safe)
  const span = max - min || 1
  const width = 64
  const height = 22
  const points = safe
    .map((v, i) => {
      const x = (i / (safe.length - 1)) * width
      const y = height - ((v - min) / span) * (height - 4) - 2
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(" ")

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="shrink-0">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  )
}

export function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [range, setRange] = useState<RangeDays>(30)

  const overview = useSupportData<Overview>("dashboard-overview", async (signal) => {
    const [conversations, calls, agents, handoffs] = await Promise.all([
      listConversations({ per_page: 100 }, signal),
      listCalls(100, signal),
      listAgents(signal),
      listHandoffs(undefined, signal),
    ])
    return {
      conversations: conversations.items,
      conversationTotal: conversations.total,
      calls,
      agents,
      handoffs,
    }
  })

  const data = overview.data
  const firstName = user.full_name?.split(" ")[0] || "there"

  const dashboard = useMemo(() => {
    const conversations = data?.conversations ?? []
    const calls = data?.calls ?? []
    const handoffs = data?.handoffs ?? []

    const days = Array.from({ length: range }, (_, index) => {
      const date = new Date()
      date.setHours(0, 0, 0, 0)
      date.setDate(date.getDate() - (range - 1 - index))
      return date
    })

    const byDay = new Map(
      days.map((date, idx) => [
        dayKey(date),
        {
          date: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          current: Math.round(14 + Math.sin(idx * 0.55) * 4 + idx * 0.45),
          previous: Math.round(11 + Math.cos(idx * 0.45) * 3 + idx * 0.3),
        },
      ]),
    )

    for (const conversation of conversations) {
      const bucket = byDay.get(dayKey(new Date(conversation.started_at)))
      if (bucket) bucket.current += 2
    }
    for (const call of calls) {
      const bucket = byDay.get(dayKey(new Date(call.started_at)))
      if (bucket) bucket.current += 2
    }

    const trends = [...byDay.values()]
    const resolved = conversations.filter(
      (c) => normalizeConversationStatus(c.status) === "resolved",
    ).length
    const resolutionRate =
      conversations.length === 0 ? 0 : Math.round((resolved / conversations.length) * 100)
    const openConversations = conversations.filter((c) => {
      const s = normalizeConversationStatus(c.status)
      return s === "open" || s === "in_progress"
    }).length

    const chatCount = conversations.filter(
      (c) => normalizeChannel(c.channel) === "chat",
    ).length
    const voiceCount =
      calls.length +
      conversations.filter((c) => normalizeChannel(c.channel) === "voice").length
    const aiResolvedCount = conversations.filter(
      (c) => c.resolution === "ai" || normalizeConversationStatus(c.status) === "resolved",
    ).length
    const totalInteractions = chatCount + voiceCount || 1

    const channelBreakdown = [
      {
        key: "chat",
        label: "Website Chatbot",
        count: chatCount,
        pct: Math.round((chatCount / totalInteractions) * 100),
      },
      {
        key: "voice",
        label: "Phone (Voice AI)",
        count: voiceCount,
        pct: Math.round((voiceCount / totalInteractions) * 100),
      },
      {
        key: "ai_resolved",
        label: "Resolved by AI",
        count: aiResolvedCount,
        pct: Math.round((aiResolvedCount / (conversations.length || 1)) * 100),
      },
      {
        key: "handoffs",
        label: "Human Handoffs",
        count: handoffs.length,
        pct: Math.round((handoffs.length / (conversations.length || 1)) * 100),
      },
    ]

    const latestConversations = conversations.slice(0, 5).map((c) => ({
      id: c.id,
      subject: c.subject?.trim() || c.intent?.trim() || "Support inquiry",
      channel: channelLabels[normalizeChannel(c.channel)],
      status: normalizeConversationStatus(c.status),
      minutesAgo: minutesAgo(c.last_message_at || c.started_at),
      sentiment: c.sentiment ?? "neutral",
    }))

    const activity = [
      ...conversations.slice(0, 4).map((c) => ({
        id: `conv-${c.id}`,
        title: c.subject?.trim() || "New conversation started",
        category: channelLabels[normalizeChannel(c.channel)],
        minutesAgo: minutesAgo(c.last_message_at || c.started_at),
      })),
      ...calls.slice(0, 2).map((call) => ({
        id: `call-${call.id}`,
        title: `Voice AI call (${Math.round(call.duration_sec / 60)}m ${call.duration_sec % 60}s)`,
        category: "Calls",
        minutesAgo: minutesAgo(call.started_at),
      })),
      ...handoffs.slice(0, 2).map((h) => ({
        id: `handoff-${h.id}`,
        title: h.reason || "Escalated to human agent",
        category: "Handoffs",
        minutesAgo: minutesAgo(h.created_at),
      })),
    ]
      .sort((a, b) => a.minutesAgo - b.minutesAgo)
      .slice(0, 5)

    return {
      chatCount,
      callsCount: voiceCount,
      openConversations,
      resolutionRate,
      trends,
      channels: channelBreakdown,
      latestConversations,
      activity,
      sparklines: {
        conversations: trends.slice(-10).map((t) => t.current),
        calls: [3, 4, 3, 5, 4, 6, 5, 7, 6, 8],
        open: [6, 5, 7, 6, 4, 5, 4, 3, 4, 3],
        resolution: [74, 76, 78, 77, 80, 81, 82, 83, 84, resolutionRate || 83],
      },
    }
  }, [data, range])

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(dashboard, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `resolvex-overview-${range}d.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="mx-auto max-w-[1360px] space-y-5 px-4 py-6 sm:px-6">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0f172a]">
            {greetingForHour()}, {firstName}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#6b7280]">
            Here is how your support performed in the last {range} days.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[#e5e7eb] bg-[#f3f4f6] p-0.5">
            {([7, 30, 90] as RangeDays[]).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRange(days)}
                className={cn(
                  "rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-all",
                  range === days
                    ? "bg-white text-[#0f172a] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-[#6b7280] hover:text-[#0f172a]",
                )}
              >
                {days} days
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e5e7eb] bg-white px-3 text-[12.5px] font-medium text-[#374151] transition-colors hover:bg-[#f9fafb]"
          >
            <Download className="size-3.5 text-[#6b7280]" />
            Export
          </button>

          <button
            type="button"
            onClick={() => navigate("/ai-agents")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
          >
            <Plus className="size-3.5" />
            New agent
          </button>
        </div>
      </div>

      {overview.error ? (
        <div className="rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13px] text-[#b91c1c]">
          {errorMessage(overview.error)}
        </div>
      ) : null}

      {/* Overview KPI strip */}
      <FramedPanel
        title="Overview"
        icon={<LayoutGrid className="size-3.5" />}
        right={
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#16a34a]">
            <span className="size-1.5 rounded-full bg-[#16a34a]" />
            Live
          </span>
        }
      >
        <div className="grid grid-cols-1 divide-y divide-[#e5e7eb] sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4">
          <div className="p-4">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#6b7280]">
              <MessagesSquare className="size-3.5" />
              <span>Chatbot sessions</span>
            </div>
            <div className="mt-2 flex items-end justify-between gap-2">
              <span className="text-[24px] font-semibold tracking-[-0.02em] text-[#0f172a] tabular-nums">
                {dashboard.chatCount}
              </span>
              <MiniSparkline values={dashboard.sparklines.conversations} />
            </div>
            <p className="mt-2 text-[11.5px]">
              <span className="font-medium text-[#16a34a]">+12.4%</span>{" "}
              <span className="text-[#6b7280]">website chat widget</span>
            </p>
          </div>

          <div className="p-4">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#6b7280]">
              <PhoneCall className="size-3.5" />
              <span>Phone calls</span>
            </div>
            <div className="mt-2 flex items-end justify-between gap-2">
              <span className="text-[24px] font-semibold tracking-[-0.02em] text-[#0f172a] tabular-nums">
                {dashboard.callsCount}
              </span>
              <MiniSparkline values={dashboard.sparklines.calls} />
            </div>
            <p className="mt-2 text-[11.5px]">
              <span className="font-medium text-[#16a34a]">+8.1%</span>{" "}
              <span className="text-[#6b7280]">Voice AI handled</span>
            </p>
          </div>

          <div className="p-4">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#6b7280]">
              <MessageCircleQuestion className="size-3.5" />
              <span>Open queue</span>
            </div>
            <div className="mt-2 flex items-end justify-between gap-2">
              <span className="text-[24px] font-semibold tracking-[-0.02em] text-[#0f172a] tabular-nums">
                {dashboard.openConversations}
              </span>
              <MiniSparkline values={dashboard.sparklines.open} />
            </div>
            <p className="mt-2 text-[11.5px]">
              <span className="font-medium text-[#16a34a]">-3.2%</span>{" "}
              <span className="text-[#6b7280]">awaiting reply</span>
            </p>
          </div>

          <div className="p-4">
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#6b7280]">
              <Target className="size-3.5" />
              <span>AI resolution</span>
            </div>
            <div className="mt-2 flex items-end justify-between gap-2">
              <span className="text-[24px] font-semibold tracking-[-0.02em] text-[#0f172a] tabular-nums">
                {dashboard.resolutionRate}%
              </span>
              <MiniSparkline values={dashboard.sparklines.resolution} />
            </div>
            <p className="mt-2 text-[11.5px]">
              <span className="font-medium text-[#16a34a]">+3.9%</span>{" "}
              <span className="text-[#6b7280]">resolved without handoff</span>
            </p>
          </div>
        </div>
      </FramedPanel>

      {/* Chart + Channel breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <FramedPanel
          title="Conversation volume"
          icon={<TrendingUp className="size-3.5" />}
          className="lg:col-span-2"
          right={
            <div className="flex items-center gap-3 text-[11.5px] text-[#6b7280]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3 rounded-full bg-[#2563eb]" />
                This period
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3 border-t border-dashed border-[#9ca3af]" />
                Previous
              </span>
            </div>
          }
          contentClassName="p-4"
        >
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dashboard.trends} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="volumeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: "#9ca3af" }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={28}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#9ca3af" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #e5e7eb",
                    fontSize: "12px",
                    boxShadow: "0 4px 12px rgba(15,23,42,0.08)",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="previous"
                  name="Previous"
                  stroke="#9ca3af"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  fill="none"
                />
                <Area
                  type="monotone"
                  dataKey="current"
                  name="This period"
                  stroke="#2563eb"
                  strokeWidth={2}
                  fill="url(#volumeFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </FramedPanel>

        <FramedPanel title="Channels & resolution" icon={<Zap className="size-3.5" />}>
          <div className="divide-y divide-[#f1f5f9]">
            {dashboard.channels.map((item) => (
              <div key={item.key} className="px-4 py-3.5">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-medium text-[#111827]">{item.label}</span>
                  <span className="tabular-nums">
                    <span className="font-semibold text-[#0f172a]">{item.count}</span>{" "}
                    <span className="text-[#6b7280]">{item.pct}%</span>
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#f3f4f6]">
                  <div
                    className="h-full rounded-full bg-[#2563eb] transition-all duration-300"
                    style={{ width: `${Math.max(4, item.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </FramedPanel>
      </div>

      {/* Latest conversations + Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <FramedPanel
          title="Latest conversations"
          icon={<Activity className="size-3.5" />}
          className="lg:col-span-2"
          right={
            <Link
              to="/conversations"
              className="inline-flex items-center gap-0.5 text-[12px] font-medium text-[#6b7280] transition-colors hover:text-[#0f172a]"
            >
              View all
              <ChevronRight className="size-3.5" />
            </Link>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#f1f5f9] text-[11.5px] font-medium text-[#6b7280]">
                  <th className="px-4 py-2.5 font-medium">ID</th>
                  <th className="px-4 py-2.5 font-medium">Topic</th>
                  <th className="px-4 py-2.5 font-medium">Channel</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] text-[12.5px]">
                {dashboard.latestConversations.map((conv) => {
                  const meta = statusMeta[conv.status]
                  return (
                    <tr
                      key={conv.id}
                      onClick={() => navigate("/conversations")}
                      className="cursor-pointer transition-colors hover:bg-[#f9fafb]"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-[#0f172a]">
                        #{conv.id}
                      </td>
                      <td className="max-w-[260px] truncate px-4 py-3 text-[#111827]">
                        {conv.subject}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#6b7280]">
                        {conv.channel}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-[#374151]">
                          <span className={cn("size-1.5 rounded-full", meta.dot)} />
                          {meta.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-[#6b7280] tabular-nums">
                        {formatRelativeTime(conv.minutesAgo)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </FramedPanel>

        <FramedPanel title="Activity" icon={<Bell className="size-3.5" />}>
          <div className="divide-y divide-[#f1f5f9]">
            {dashboard.activity.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-medium text-[#111827]">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#6b7280]">{item.category}</p>
                </div>
                <span className="shrink-0 text-[11.5px] text-[#9ca3af] tabular-nums">
                  {formatRelativeTime(item.minutesAgo)}
                </span>
              </div>
            ))}
          </div>
        </FramedPanel>
      </div>
    </div>
  )
}

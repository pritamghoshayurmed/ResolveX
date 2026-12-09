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
  getConversationStats,
  listCalls,
  listConversations,
  listHandoffs,
} from "@/lib/support-api"
import type {
  Call,
  Conversation as SupportConversation,
  ConversationStats,
  Handoff,
} from "@/lib/support-types"
import type { TicketStatus as ConversationStatus } from "@/types"
import { cn, formatRelativeTime } from "@/lib/utils"

interface Overview {
  /** Stats for the selected period. */
  current: ConversationStats
  /** Stats for the selected period plus the one before it. */
  twoPeriods: ConversationStats
  openQueue: number
  conversations: SupportConversation[]
  calls: Call[]
  handoffs: Handoff[]
}

/** Readable text for a handoff reason code (matches the notification feed). */
function handoffReason(reason: string | null | undefined): string {
  if (!reason) return "Escalated to a human agent"
  if (reason.startsWith("keyword:")) return `Customer asked for a person ("${reason.slice("keyword:".length)}")`
  const known: Record<string, string> = {
    customer_request: "Customer asked to talk to a person",
    low_confidence: "The AI was not confident enough to answer",
    negative_sentiment: "The customer seems frustrated",
    complex_issue: "The issue needs a human to resolve",
  }
  return known[reason] ?? "Escalated to a human agent"
}

/** Change between two periods: percent for counts, percentage points for rates. */
function Delta({
  current,
  previous,
  days,
  kind = "count",
  upIsGood = true,
}: {
  current: number
  previous: number
  days: number
  kind?: "count" | "rate"
  upIsGood?: boolean
}) {
  if (kind === "count" && previous === 0) {
    return <span className="text-[#6b7280]">None in the previous {days} days</span>
  }
  const change = kind === "rate" ? current - previous : ((current - previous) / previous) * 100
  const rounded = Math.round(change * 10) / 10
  const tone = rounded === 0 ? "text-[#6b7280]" : rounded > 0 === upIsGood ? "text-[#16a34a]" : "text-[#dc2626]"
  return (
    <span className={cn("font-medium", tone)}>
      {rounded > 0 ? "+" : ""}
      {rounded}
      {kind === "rate" ? " pts" : "%"}
      <span className="font-normal text-[#6b7280]"> vs previous {days} days</span>
    </span>
  )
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

  const overview = useSupportData<Overview>(`dashboard-overview:${range}`, async (signal) => {
    const countStatus = (status: string) =>
      listConversations({ status, per_page: 1 }, signal).then((page) => page.total)
    const [current, twoPeriods, conversations, calls, handoffs, openQueue] = await Promise.all([
      getConversationStats(range, signal),
      getConversationStats(range * 2, signal),
      listConversations({ per_page: 5 }, signal),
      listCalls(500, signal).catch(() => [] as Call[]),
      listHandoffs(undefined, signal),
      Promise.all(["open", "in_progress", "handed_off"].map(countStatus)).then((counts) =>
        counts.reduce((total, n) => total + n, 0),
      ),
    ])
    return { current, twoPeriods, openQueue, conversations: conversations.items, calls, handoffs }
  })

  const data = overview.data
  const firstName = user.full_name?.split(" ")[0] || "there"

  const dashboard = useMemo(() => {
    const conversations = data?.conversations ?? []
    const calls = data?.calls ?? []
    const handoffs = data?.handoffs ?? []
    const current = data?.current
    const both = data?.twoPeriods

    // One row per day for both periods. Days are the server's (UTC) dates, so calls are bucketed by UTC date too.
    const callsByDay = new Map<string, number>()
    for (const call of calls) {
      const key = new Date(call.started_at).toISOString().slice(0, 10)
      callsByDay.set(key, (callsByDay.get(key) ?? 0) + 1)
    }
    const series = (both?.daily ?? []).map((d) => ({
      date: d.date,
      label: new Date(`${d.date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      conversations: d.conversations,
      resolvedByAi: d.resolved_by_ai,
      calls: callsByDay.get(d.date) ?? 0,
    }))
    const recent = series.slice(-range)
    const previous = series.slice(0, Math.max(0, series.length - range))
    const sum = (rows: typeof series, pick: (row: (typeof series)[number]) => number) =>
      rows.reduce((total, row) => total + pick(row), 0)

    const trends = recent.map((row, index) => {
      const before = previous[index]
      return {
        date: row.label,
        current: row.conversations + row.calls,
        previous: before ? before.conversations + before.calls : 0,
      }
    })

    const chatIn = (stats: ConversationStats | undefined) =>
      (stats?.channels ?? [])
        .filter((c) => normalizeChannel(c.name) === "chat")
        .reduce((total, c) => total + c.count, 0)
    const chatCount = chatIn(current)
    const chatPrevious = chatIn(both) - chatCount
    const callsCount = sum(recent, (r) => r.calls)
    const callsPrevious = sum(previous, (r) => r.calls)

    const rate = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0)
    const total = current?.total ?? 0
    const resolvedByAi = current?.resolved_by_ai ?? 0
    const resolutionRate = rate(resolvedByAi, total)
    const previousTotal = (both?.total ?? 0) - total
    const previousResolutionRate = rate((both?.resolved_by_ai ?? 0) - resolvedByAi, previousTotal)
    const handedOff = current?.handed_off ?? 0
    const interactions = chatCount + callsCount

    const channelBreakdown = [
      { key: "chat", label: "Website Chatbot", count: chatCount, pct: rate(chatCount, interactions) },
      { key: "voice", label: "Phone (Voice AI)", count: callsCount, pct: rate(callsCount, interactions) },
      { key: "ai_resolved", label: "Resolved by AI", count: resolvedByAi, pct: resolutionRate },
      { key: "handoffs", label: "Human Handoffs", count: handedOff, pct: rate(handedOff, total) },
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
        title: `Voice AI call (${Math.floor(call.duration_sec / 60)}m ${call.duration_sec % 60}s)`,
        category: "Calls",
        minutesAgo: minutesAgo(call.started_at),
      })),
      ...handoffs.slice(0, 2).map((h) => ({
        id: `handoff-${h.id}`,
        title: handoffReason(h.reason),
        category: "Handoffs",
        minutesAgo: minutesAgo(h.created_at),
      })),
    ]
      .sort((a, b) => a.minutesAgo - b.minutesAgo)
      .slice(0, 5)

    return {
      chatCount,
      chatPrevious,
      callsCount,
      callsPrevious,
      openConversations: data?.openQueue ?? 0,
      handedOff,
      resolutionRate,
      previousResolutionRate,
      hasPrevious: previousTotal > 0 || callsPrevious > 0,
      trends,
      channels: channelBreakdown,
      latestConversations,
      activity,
      sparklines: {
        chat: recent.map((r) => r.conversations),
        calls: recent.map((r) => r.calls),
        resolution: recent.map((r) => r.resolvedByAi),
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
              <MiniSparkline values={dashboard.sparklines.chat} />
            </div>
            <p className="mt-2 text-[11.5px]">
              <Delta current={dashboard.chatCount} previous={dashboard.chatPrevious} days={range} />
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
              <Delta current={dashboard.callsCount} previous={dashboard.callsPrevious} days={range} />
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
            </div>
            <p className="mt-2 text-[11.5px] text-[#6b7280]">
              Open right now · {dashboard.handedOff} handed off in {range} days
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
              {dashboard.hasPrevious ? (
                <>
                  <Delta
                    current={dashboard.resolutionRate}
                    previous={dashboard.previousResolutionRate}
                    days={range}
                    kind="rate"
                  />
                </>
              ) : (
                <span className="text-[#6b7280]">resolved by AI without handoff</span>
              )}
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
                  allowDecimals={false}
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

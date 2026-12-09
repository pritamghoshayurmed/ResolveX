import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  ArrowDown,
  ArrowUp,
  Bot,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Gauge,
  Headphones,
  Pause,
  Phone,
  Play,
  Settings,
  ShieldCheck,
  UserRound,
  UsersRound,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { motion } from "framer-motion"
import { Panel, PanelHeader } from "@/components/ui/panel"
import { SelectMenu } from "@/components/ui/select-menu"
import { Switch } from "@/components/ui/switch"
import { Area, AreaChart } from "recharts"
import {
  waveform,
  type CallDetail,
  type CallOutcome,
  type CallRecord,
} from "@/data/callsDetail"
import { useSupportData } from "@/hooks/use-support-data"
import { errorMessage, getSettingsSection } from "@/lib/api"
import { getCall, listAgents, listCalls, listPhoneNumbers, toggleAgent } from "@/lib/support-api"
import type { Agent, Call as SupportCall, CallDetailResponse, PhoneNumber } from "@/lib/support-types"
import { cn } from "@/lib/utils"

/* ---------------------------------- helpers ---------------------------------- */

const intentTones: Record<string, string> = {
  blue: "bg-[#eff6ff] text-[#2563eb]",
  purple: "bg-[#faf5ff] text-[#7c3aed]",
  green: "bg-[#ecfdf5] text-[#059669]",
  red: "bg-[#fef2f2] text-[#dc2626]",
}

const outcomeMeta: Record<CallOutcome, { label: string; className: string }> = {
  ai_resolved: { label: "AI Resolved", className: "bg-[#ecfdf5] text-[#059669]" },
  human_transfer: { label: "Human Transfer", className: "bg-[#fff7ed] text-[#c2410c]" },
  missed: { label: "Missed", className: "bg-[#fef2f2] text-[#dc2626]" },
}

const avatarPalette = [
  { bg: "#dbeafe", fg: "#2563eb" },
  { bg: "#ffedd5", fg: "#ea580c" },
  { bg: "#f3e8ff", fg: "#7c3aed" },
  { bg: "#dcfce7", fg: "#16a34a" },
  { bg: "#eee7fe", fg: "#6d28d9" },
  { bg: "#ffe4e6", fg: "#e11d48" },
  { bg: "#d1fae5", fg: "#059669" },
  { bg: "#fef9c3", fg: "#ca8a04" },
]

function initialsOf(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

function motionDelay(index: number) {
  return { duration: 0.45, delay: index * 0.06, ease: [0.21, 0.5, 0.4, 1] as const }
}

function callOutcome(call: SupportCall): CallOutcome {
  const value = `${call.disposition ?? ""} ${call.status}`.toLowerCase()
  if (value.includes("miss") || value.includes("fail") || value.includes("no_answer")) return "missed"
  if (value.includes("transfer") || value.includes("escalat")) return "human_transfer"
  return "ai_resolved"
}

function durationLabel(seconds: number) {
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

function relativeCallTime(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000))
  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} hr ago`
  return `${Math.floor(minutes / 1440)} d ago`
}

function toCallRecord(call: SupportCall): CallRecord & { direction: "Inbound" | "Outbound" } {
  const outcome = callOutcome(call)
  const phone = call.from_number ?? call.to_number ?? "Unknown number"
  return {
    id: call.id,
    customerName: call.from_number ? `Caller ${call.from_number.slice(-4)}` : "Unknown caller",
    company: call.direction === "outbound" ? "Outbound call" : "Inbound call",
    direction: call.direction === "outbound" ? "Outbound" : "Inbound",
    phone,
    intent: call.summary ? call.summary.slice(0, 32) : "Voice support",
    intentTone: outcome === "missed" ? "red" : outcome === "human_transfer" ? "purple" : "blue",
    duration: durationLabel(call.duration_sec),
    durationSec: call.duration_sec,
    outcome,
    timeLabel: relativeCallTime(call.started_at),
  }
}

const CUSTOMER_ROLES = new Set(["user", "customer", "caller", "human"])

/** Transcript entries as "m:ss into the call" turns. */
function toTranscript(call: SupportCall, entries: CallDetailResponse["transcript"]): CallDetail["transcript"] {
  const start = new Date(call.started_at).getTime()
  return entries
    .filter((entry) => entry.text)
    .map((entry) => {
      const offset = entry.at ? Math.max(0, Math.round((new Date(entry.at).getTime() - start) / 1000)) : null
      return {
        from: CUSTOMER_ROLES.has(entry.role.toLowerCase()) ? ("customer" as const) : ("ai" as const),
        time: offset === null ? "" : `${Math.floor(offset / 60)}:${String(offset % 60).padStart(2, "0")}`,
        text: entry.text,
      }
    })
}

function toCallDetail(call: SupportCall, loaded?: CallDetailResponse | null): CallDetail & {
  recordingUrl: string | null
  conversationId: string | null
} {
  const outcome = callOutcome(call)
  const summary = (call.summary ?? "No call summary was generated.")
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean)
  return {
    name: call.from_number ? `Caller ${call.from_number.slice(-4)}` : "Unknown caller",
    company: call.direction === "outbound" ? "Outbound call" : "Inbound call",
    phone: call.from_number ?? call.to_number ?? "Unknown number",
    date: new Date(call.started_at).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    time: new Date(call.started_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
    outcome,
    intent: call.summary ? call.summary.slice(0, 32) : "Voice support",
    intentTone: outcome === "missed" ? "red" : outcome === "human_transfer" ? "purple" : "blue",
    duration: durationLabel(call.duration_sec),
    durationSec: call.duration_sec,
    transcript: loaded ? toTranscript(call, loaded.transcript) : [],
    recordingUrl: loaded?.recording_url ?? null,
    conversationId: call.conversation_id,
    summary,
    insights: [
      { label: "Status", value: call.status, tone: "bg-[#eff6ff] text-[#2563eb]" },
      { label: "Direction", value: call.direction, tone: "" },
      { label: "Disposition", value: call.disposition ?? "Not set", tone: "" },
    ],
    topics: call.summary ? call.summary.split(/\s+/).filter((word) => word.length > 6).slice(0, 3) : [],
  }
}

/* ------------------------------------ page ------------------------------------ */

type CallsTab = "all" | "ai_resolved" | "human_transfer" | "missed"

export function Calls() {
  const [tab, setTab] = useState<CallsTab>("all")
  const [statusFilter, setStatusFilter] = useState("All Status")
  const [directionFilter, setDirectionFilter] = useState("All Directions")
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)
  const [selectedId, setSelectedId] = useState("")
  const [actionError, setActionError] = useState("")

  const callsData = useSupportData("calls", async (signal) => {
    const [calls, agents, numbers, workspace] = await Promise.all([
      listCalls(500, signal),
      listAgents(signal),
      listPhoneNumbers(signal).catch(() => [] as PhoneNumber[]),
      getSettingsSection("workspace").catch(() => null),
    ])
    return {
      calls,
      voiceAgent: agents.find((agent) => agent.type === "voice"),
      numbers,
      businessHours: typeof workspace?.values.businessHours === "string" ? workspace.values.businessHours : null,
    }
  })

  const calls = callsData.data?.calls ?? []
  const voiceAgent: Agent | undefined = callsData.data?.voiceAgent
  const agentOnline = voiceAgent?.status === "active"
  const recentCalls = calls.map(toCallRecord)

  const selected = recentCalls.find((call) => call.id === selectedId) ?? recentCalls[0]
  const selectedCall = calls.find((call) => call.id === selected?.id)
  const [loadedDetail, setLoadedDetail] = useState<CallDetailResponse | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  useEffect(() => {
    if (!selectedCall?.id) return
    const controller = new AbortController()
    setLoadedDetail(null)
    setDetailLoading(true)
    getCall(selectedCall.id, controller.signal)
      .then((result) => setLoadedDetail(result))
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false)
      })
    return () => controller.abort()
  }, [selectedCall?.id])

  const detail = selectedCall
    ? toCallDetail(selectedCall, loadedDetail?.call.id === selectedCall.id ? loadedDetail : null)
    : null

  useEffect(() => {
    if (!selectedId && recentCalls[0]) setSelectedId(recentCalls[0].id)
  }, [recentCalls, selectedId])

  const rows = useMemo(
    () =>
      recentCalls
        .filter((c) => tab === "all" || c.outcome === tab)
        .filter(
          (c) =>
            statusFilter === "All Status" ||
            outcomeMeta[c.outcome].label === statusFilter,
        )
        .filter((c) => directionFilter === "All Directions" || c.direction === directionFilter),
    [recentCalls, tab, statusFilter, directionFilter],
  )
  const pageCount = Math.max(1, Math.ceil(rows.length / perPage))
  const currentPage = Math.min(page, pageCount)
  const pageRows = rows.slice((currentPage - 1) * perPage, currentPage * perPage)

  useEffect(() => {
    setPage(1)
  }, [tab, statusFilter, directionFilter, perPage])

  const countOutcome = (outcome: CallOutcome) =>
    recentCalls.filter((call) => call.outcome === outcome).length
  const callVolume = useMemo(() => {
    const buckets = new Map<string, { date: string; aiRes: number; transfer: number }>()
    for (let offset = 29; offset >= 0; offset -= 1) {
      const date = new Date()
      date.setDate(date.getDate() - offset)
      const key = date.toISOString().slice(0, 10)
      buckets.set(key, {
        date: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        aiRes: 0,
        transfer: 0,
      })
    }
    for (const call of calls) {
      const key = new Date(call.started_at).toISOString().slice(0, 10)
      const bucket = buckets.get(key)
      if (!bucket) continue
      if (callOutcome(call) === "human_transfer") bucket.transfer += 1
      else bucket.aiRes += 1
    }
    return Array.from(buckets.values())
  }, [calls])

  const kpis = useMemo(() => buildCallKpis(calls), [calls])

  const tabCounts: { key: CallsTab; label: string; count: number }[] = [
    { key: "all", label: "All Calls", count: recentCalls.length },
    { key: "ai_resolved", label: "AI Resolved", count: countOutcome("ai_resolved") },
    { key: "human_transfer", label: "Human Transfer", count: countOutcome("human_transfer") },
    { key: "missed", label: "Missed", count: countOutcome("missed") },
  ]

  const changeAgentOnline = async () => {
    if (!voiceAgent) return
    setActionError("")
    try {
      await toggleAgent(voiceAgent.id, voiceAgent.status !== "active")
      callsData.reload()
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
            Calls (Voice AI)
          </h1>
          <p className="mt-0.5 text-[13px] text-[#6b7280]">
            Manage and monitor all customer calls handled by your AI voice agent.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/voice-agent"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
          >
            <Settings className="size-3.5" strokeWidth={2} />
            Configure Voice Agent
          </Link>
        </div>
      </div>

      {actionError || callsData.error ? (
        <div className="mb-4 rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13px] text-[#b91c1c]">
          {actionError || errorMessage(callsData.error)}
        </div>
      ) : null}

      {/* Balanced layout */}
      <div className="space-y-5">
        {/* Unified KPI strip */}
        <div className="rounded-[14px] border border-[#e5e7eb] bg-[#f8f9fa] p-1">
          <div className="flex items-center justify-between px-3 py-2">
            <span className="text-[12.5px] font-medium text-[#374151]">Voice AI Overview</span>
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#16a34a]">
              <span className="size-1.5 rounded-full bg-[#16a34a]" />
              Live
            </span>
          </div>
          <div className="grid grid-cols-1 divide-y divide-[#e5e7eb] overflow-hidden rounded-[10px] border border-[#e5e7eb] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4">
            {kpis.map((k, i) => (
              <CallMetricCard key={k.id} kpi={k} index={i} />
            ))}
          </div>
        </div>

        {/* Chart + Voice Agent Status */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={motionDelay(1)}
            className="lg:col-span-2"
          >
            <CallVolumeChart volume={callVolume} />
          </motion.div>

          <VoiceAgentStatus
            online={agentOnline}
            configured={Boolean(voiceAgent)}
            onToggle={changeAgentOnline}
            agent={voiceAgent ?? null}
            numbers={callsData.data?.numbers ?? []}
            businessHours={callsData.data?.businessHours ?? null}
          />
        </div>

        {/* Recent calls + Selected Call Details */}
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={motionDelay(2)}
            className="xl:col-span-2"
          >
            <Panel className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
                <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">
                  Recent Calls
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <SelectMenu
                    value={statusFilter}
                    options={["All Status", "AI Resolved", "Human Transfer", "Missed"]}
                    onChange={setStatusFilter}
                    className="h-8.5 text-[13px]"
                  />
                  <SelectMenu
                    value={directionFilter}
                    options={["All Directions", "Inbound", "Outbound"]}
                    onChange={setDirectionFilter}
                    className="h-8.5 text-[13px]"
                  />
                </div>
              </div>

              {/* Tabs */}
              <div className="mt-3 flex items-center gap-1 border-b border-[#e8ebf1] px-5">
                {tabCounts.map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setTab(t.key)}
                    role="tab"
                    aria-selected={tab === t.key}
                    className={cn(
                      "relative flex items-center gap-1.5 px-2.5 pb-2.5 pt-1 text-[13px] font-medium transition-colors",
                      "after:absolute after:inset-x-0 after:bottom-[-1px] after:h-[2.5px] after:rounded-full after:bg-[#2563eb] after:transition-opacity",
                      tab === t.key
                        ? "text-[#2563eb] after:opacity-100"
                        : "text-[#64748b] after:opacity-0 hover:text-[#0f172a]",
                    )}
                  >
                    {t.label}
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[11px] font-semibold",
                        tab === t.key ? "bg-[#2563eb] text-white" : "bg-[#f1f5f9] text-[#64748b]",
                      )}
                    >
                      {t.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#eef1f6] text-[12px] font-medium text-[#94a3b8]">
                      <th className="w-10 py-3 pl-5 font-medium">
                        <input type="checkbox" aria-label="Select all calls" className="size-3.5 accent-[#2563eb]" />
                      </th>
                      <th className="py-3 font-medium">Call ID</th>
                      <th className="py-3 font-medium">Customer</th>
                      <th className="py-3 font-medium">Phone Number</th>
                      <th className="py-3 font-medium">Intent</th>
                      <th className="py-3 font-medium">Duration</th>
                      <th className="py-3 font-medium">Status</th>
                      <th className="py-3 font-medium">Time</th>
                      <th className="py-3 pr-5 text-right font-medium">Recording</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.map((call, i) => (
                      <CallRow
                        key={call.id}
                        call={call}
                        index={i}
                        selected={call.id === selectedId}
                        onSelect={() => setSelectedId(call.id)}
                      />
                    ))}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={9} className="py-10 text-center text-[13px] text-[#94a3b8]">
                          {callsData.loading
                            ? "Loading calls..."
                            : recentCalls.length === 0
                              ? "No calls yet. Voice sessions will appear here."
                              : "No calls match your filters."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef1f6] px-5 py-3.5">
                <p className="text-[12.5px] text-[#94a3b8]">
                  Showing {rows.length === 0 ? 0 : (currentPage - 1) * perPage + 1} to{" "}
                  {Math.min(currentPage * perPage, rows.length)} of {rows.length} calls
                </p>
                <div className="flex items-center gap-1.5">
                  <PaginationButton dir="prev" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)} />
                  {Array.from({ length: pageCount }, (_, index) => index + 1)
                    .filter((p) => p === 1 || p === pageCount || Math.abs(p - currentPage) <= 1)
                    .map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPage(p)}
                        aria-current={p === currentPage ? "page" : undefined}
                        className={cn(
                          "flex size-8 items-center justify-center rounded-lg text-[12.5px] font-medium transition-colors",
                          p === currentPage ? "bg-[#2563eb] text-white" : "text-[#475569] hover:bg-[#f1f5f9]",
                        )}
                      >
                        {p}
                      </button>
                    ))}
                  <PaginationButton
                    dir="next"
                    disabled={currentPage >= pageCount}
                    onClick={() => setPage(currentPage + 1)}
                  />
                  <SelectMenu
                    value={`${perPage} per page`}
                    options={["10 per page", "20 per page", "50 per page"]}
                    onChange={(value) => setPerPage(Number.parseInt(value, 10))}
                    className="ml-2 h-8.5 text-[12.5px]"
                  />
                </div>
              </div>
            </Panel>
          </motion.div>

          <CallDetailsPanel detail={detail} loading={detailLoading} />
        </div>
      </div>
    </div>
  )
}

/* ------------------------------- metric card ------------------------------- */

const toneStyles = {
  green: {
    iconBg: "bg-[#dcfce7] text-[#16a34a]",
    line: "#22c55e",
    fill: ["rgba(34,197,94,0.18)", "rgba(34,197,94,0)"],
  },
  purple: {
    iconBg: "bg-[#f3e8ff] text-[#9333ea]",
    line: "#a855f7",
    fill: ["rgba(168,85,247,0.18)", "rgba(168,85,247,0)"],
  },
  blue: {
    iconBg: "bg-[#dbeafe] text-[#2563eb]",
    line: "#2563eb",
    fill: ["rgba(37,99,235,0.18)", "rgba(37,99,235,0)"],
  },
} as const

const kpiIcons: Record<string, typeof Phone> = {
  total: Phone,
  resolved: CheckCircle2,
  transfer: UsersRound,
  duration: Clock,
}

interface CallKpi {
  id: "total" | "resolved" | "transfer" | "duration"
  title: string
  display: string
  value: number
  /** Last 15 days vs the 15 before; null when there is nothing to compare. */
  deltaPct: number | null
  /** Whether a rise is good news for this metric. */
  upIsGood: boolean
  tone: keyof typeof toneStyles
  sparkline: number[]
}

/** KPIs over the last 30 days of calls, with daily sparklines and a 15-day comparison. */
function buildCallKpis(calls: SupportCall[]): CallKpi[] {
  const dayMs = 86_400_000
  const now = Date.now()
  const daily = Array.from({ length: 30 }, () => ({ total: 0, resolved: 0, transfer: 0, durationSum: 0 }))
  for (const call of calls) {
    const age = Math.floor((now - new Date(call.started_at).getTime()) / dayMs)
    if (age < 0 || age >= 30) continue
    const bucket = daily[29 - age]
    const outcome = callOutcome(call)
    bucket.total += 1
    if (outcome === "ai_resolved") bucket.resolved += 1
    if (outcome === "human_transfer") bucket.transfer += 1
    bucket.durationSum += call.duration_sec
  }
  const sum = (from: number, to: number, pick: (d: (typeof daily)[number]) => number) =>
    daily.slice(from, to).reduce((total, d) => total + pick(d), 0)
  const delta = (previous: number, recent: number) =>
    previous > 0 ? Math.round(((recent - previous) / previous) * 1000) / 10 : null
  const avg = (from: number, to: number) => {
    const count = sum(from, to, (d) => d.total)
    return count ? sum(from, to, (d) => d.durationSum) / count : 0
  }
  const count = (key: "total" | "resolved" | "transfer") => ({
    value: sum(0, 30, (d) => d[key]),
    deltaPct: delta(sum(0, 15, (d) => d[key]), sum(15, 30, (d) => d[key])),
    sparkline: daily.map((d) => d[key]),
  })
  const total = count("total")
  const resolved = count("resolved")
  const transfer = count("transfer")
  const avgDuration = Math.round(avg(0, 30))
  return [
    { id: "total", title: "Total Calls", display: String(total.value), upIsGood: true, tone: "green", ...total },
    { id: "resolved", title: "AI Resolved", display: String(resolved.value), upIsGood: true, tone: "green", ...resolved },
    { id: "transfer", title: "Transferred to Human", display: String(transfer.value), upIsGood: false, tone: "purple", ...transfer },
    {
      id: "duration",
      title: "Avg. Call Duration",
      value: avgDuration,
      display: durationLabel(avgDuration),
      deltaPct: avg(0, 15) > 0 ? delta(avg(0, 15), avg(15, 30)) : null,
      upIsGood: false,
      tone: "blue",
      sparkline: daily.map((d) => (d.total ? Math.round(d.durationSum / d.total) : 0)),
    },
  ]
}

function CallMetricCard({
  kpi,
  index: _index,
}: {
  kpi: CallKpi
  index: number
}) {
  const t = toneStyles[kpi.tone]
  const Icon = kpiIcons[kpi.id]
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
        <div className="h-[28px] w-[68px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={`spark-${kpi.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={t.fill[0]} />
                  <stop offset="100%" stopColor={t.fill[1]} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="v"
                stroke={t.line}
                strokeWidth={1.5}
                fill={`url(#spark-${kpi.id})`}
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <p className="mt-2 flex items-center gap-1 text-[11.5px]">
        {kpi.deltaPct === null ? (
          <span className="text-[#6b7280]">Last 30 days</span>
        ) : (
          <>
            <span
              className={cn(
                "inline-flex items-center gap-0.5 font-medium",
                kpi.deltaPct === 0
                  ? "text-[#6b7280]"
                  : kpi.deltaPct > 0 === kpi.upIsGood
                    ? "text-[#16a34a]"
                    : "text-[#dc2626]",
              )}
            >
              {kpi.deltaPct >= 0 ? (
                <ArrowUp className="size-3" strokeWidth={2.3} />
              ) : (
                <ArrowDown className="size-3" strokeWidth={2.3} />
              )}
              {Math.abs(kpi.deltaPct)}%
            </span>
            <span className="text-[#6b7280]">vs previous 15 days</span>
          </>
        )}
      </p>
    </div>
  )
}

/* ------------------------------ volume chart ------------------------------ */

function CallVolumeChart({
  volume,
}: {
  volume: { date: string; aiRes: number; transfer: number }[]
}) {
  const [range, setRange] = useState("Last 30 days")
  const slice = range === "Last 7 days" ? 7 : range === "Last 14 days" ? 14 : 30
  const data = volume.slice(-slice)

  return (
    <Panel className="overflow-hidden">
      <PanelHeader
        title="Call Volume"
        action={
          <div className="flex flex-wrap items-center gap-3">
            <div className="hidden items-center gap-3.5 sm:flex">
              <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#475569]">
                <span className="size-2.5 rounded-full bg-[#3b82f6]" /> AI Resolved
              </span>
              <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#475569]">
                <span className="size-2.5 rounded-full bg-[#a855f7]" /> Human Transfer
              </span>
            </div>
            <SelectMenu
              value={range}
              options={["Last 7 days", "Last 14 days", "Last 30 days"]}
              onChange={setRange}
              className="h-8.5 text-[13px]"
            />
          </div>
        }
      />
      <div className="h-[240px] px-2 pb-3 sm:px-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid strokeDasharray="3 3" stroke="#eef1f6" vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              interval={3}
              dy={6}
            />
            <YAxis
              domain={[0, (dataMax: number) => Math.max(4, dataMax)]}
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              width={28}
            />
            <Tooltip
              cursor={{ fill: "#f1f5f9" }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null
                return (
                  <div className="rounded-xl border border-[#e8ebf1] bg-white px-3.5 py-2.5 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.16)]">
                    <p className="mb-1.5 text-[12px] font-semibold text-[#0f172a]">
                      {label}, 2026
                    </p>
                    <div className="flex items-center gap-2 py-0.5 text-[12.5px]">
                      <span className="size-2 rounded-full bg-[#3b82f6]" />
                      <span className="text-[#64748b]">AI Resolved</span>
                      <span className="ml-auto pl-4 font-semibold text-[#0f172a]">
                        {payload.find((p) => p.dataKey === "aiRes")?.value}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 py-0.5 text-[12.5px]">
                      <span className="size-2 rounded-full bg-[#a855f7]" />
                      <span className="text-[#64748b]">Human Transfer</span>
                      <span className="ml-auto pl-4 font-semibold text-[#0f172a]">
                        {payload.find((p) => p.dataKey === "transfer")?.value}
                      </span>
                    </div>
                  </div>
                )
              }}
            />
            <Bar dataKey="aiRes" stackId="calls" fill="#3b82f6" radius={[0, 0, 0, 0]} animationDuration={900} />
            <Bar dataKey="transfer" stackId="calls" fill="#c4b5fd" radius={[4, 4, 0, 0]} animationDuration={900} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  )
}

/* -------------------------------- table row -------------------------------- */

function CallRow({
  call,
  index,
  selected,
  onSelect,
}: {
  call: CallRecord
  index: number
  selected: boolean
  onSelect: () => void
}) {
  const color = avatarPalette[index % avatarPalette.length]
  const outcome = outcomeMeta[call.outcome]

  return (
    <tr
      onClick={onSelect}
      className={cn(
        "cursor-pointer border-b border-[#f1f5f9] text-[13px] transition-colors last:border-b-0",
        selected ? "bg-[#eef4ff]" : "hover:bg-[#f8fafc]",
      )}
    >
      <td className="py-3 pl-5" onClick={(e) => e.stopPropagation()}>
        <input type="checkbox" aria-label={`Select ${call.id}`} className="size-3.5 accent-[#2563eb]" />
      </td>
      <td className="py-3 font-semibold text-[#0f172a]">{call.id}</td>
      <td className="py-3">
        <span className="flex items-center gap-2.5">
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-[11.5px] font-semibold"
            style={{ backgroundColor: color.bg, color: color.fg }}
          >
            {initialsOf(call.customerName)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-semibold text-[#0f172a]">
              {call.customerName}
            </span>
            <span className="block truncate text-[11.5px] text-[#94a3b8]">{call.company}</span>
          </span>
        </span>
      </td>
      <td className="py-3 text-[#475569]">{call.phone}</td>
      <td className="py-3">
        <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium", intentTones[call.intentTone])}>
          {call.intent}
        </span>
      </td>
      <td className="py-3 text-[#475569]">{call.duration}</td>
      <td className="py-3">
        <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium", outcome.className)}>
          {outcome.label}
        </span>
      </td>
      <td className="py-3 text-[#64748b]">{call.timeLabel}</td>
      <td className="py-3 pr-5">
        <span className="flex items-center justify-end gap-1">
          <button
            type="button"
            aria-label={`Open call ${call.id}`}
            title="Open call details and recording"
            className="flex size-8 items-center justify-center rounded-lg border border-[#dbeafe] bg-[#eff6ff] text-[#2563eb] transition-colors hover:bg-[#dbeafe]"
          >
            <Play className="size-3.5 fill-current" />
          </button>
        </span>
      </td>
    </tr>
  )
}

function PaginationButton({
  dir,
  disabled,
  onClick,
}: {
  dir: "prev" | "next"
  disabled: boolean
  onClick: () => void
}) {
  const [hover, setHover] = useState(false)
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === "prev" ? "Previous page" : "Next page"}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={cn(
        "flex size-8 items-center justify-center rounded-lg border transition-colors",
        dir === "prev" ? "border-[#e2e8f0]" : "border-[#e2e8f0]",
        hover && !disabled ? "bg-[#f1f5f9]" : "bg-white",
        "disabled:cursor-not-allowed disabled:opacity-50",
      )}
    >
      {dir === "prev" ? (
        <ChevronLeft className="size-4 text-[#64748b]" />
      ) : (
        <ChevronRight className="size-4 text-[#64748b]" />
      )}
    </button>
  )
}

/* ---------------------------- voice agent status ---------------------------- */

function VoiceAgentStatus({
  online,
  configured,
  onToggle,
  agent,
  numbers,
  businessHours,
}: {
  online: boolean
  configured: boolean
  onToggle: () => void
  agent: Agent | null
  numbers: PhoneNumber[]
  businessHours: string | null
}) {
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)
  const rowIcons: Record<string, typeof Clock> = {
    clock: Clock,
    phone: Phone,
    shield: ShieldCheck,
  }
  const number = numbers.find((n) => agent && n.agent_id === agent.id) ?? numbers[0] ?? null
  const escalation = agent?.draft_config.escalation
  const transfer = agent?.draft_config.voice?.transfer
  const rows = [
    {
      icon: "clock",
      title: "Business Hours",
      sub: businessHours ?? "Not set (Settings → Channels)",
      to: "/settings?section=channels",
    },
    {
      icon: "phone",
      title: "Call Handling",
      sub: !agent ? "No voice agent yet" : online ? "AI answers and handles calls" : "Voice agent is paused",
      to: "/voice-agent",
    },
    {
      icon: "shield",
      title: "Escalation Rules",
      sub:
        transfer?.enabled && transfer.phone_number
          ? `Transfer to ${transfer.phone_number}${escalation?.enabled ? " when confidence is low" : ""}`
          : escalation?.enabled
            ? `Hand off below ${Math.round((escalation.confidence_threshold ?? 0) * 100)}% confidence`
            : "No escalation configured",
      to: "/voice-agent",
    },
  ]

  const copyNumber = () => {
    if (!number) return
    void navigator.clipboard?.writeText(number.e164).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={motionDelay(0)}>
      <Panel>
        <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5">
          <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">
            Voice Agent Status
          </h2>
          <span className="flex items-center gap-2">
            <span
              className={cn(
                "flex items-center gap-1.5 text-[12.5px] font-medium",
                online && configured ? "text-[#16a34a]" : "text-[#64748b]",
              )}
            >
              <span
                className={cn("size-1.5 rounded-full", online && configured ? "bg-[#22c55e]" : "bg-[#94a3b8]")}
              />
              {configured ? (online ? "Online" : "Paused") : "Not configured"}
            </span>
            <Switch checked={online} onCheckedChange={onToggle} ariaLabel="Toggle voice agent" />
          </span>
        </div>

        <div className="px-5">
          {/* Support number */}
          <div className="flex items-center gap-3 rounded-[12px] border border-[#e8ebf1] px-3.5 py-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#dcfce7] text-[#16a34a]">
              <Phone className="size-4.5" strokeWidth={2} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate text-[14px] font-semibold text-[#0f172a]">
                  {number?.e164 ?? "No phone number"}
                </span>
                {number && (
                  <button
                    type="button"
                    onClick={copyNumber}
                    aria-label="Copy phone number"
                    className="flex size-6 items-center justify-center rounded-md text-[#94a3b8] transition-colors hover:bg-[#f1f5f9] hover:text-[#475569]"
                  >
                    {copied ? <Check className="size-3.5 text-[#16a34a]" /> : <Copy className="size-3.5" />}
                  </button>
                )}
              </span>
              <span className="mt-0.5 block truncate text-[12px] text-[#94a3b8]">
                {number ? (number.label ?? "Support number") : "Add a number to receive calls"}
              </span>
            </span>
          </div>

          {/* Config rows */}
          <div className="mt-1.5">
            {rows.map((row, i) => {
              const Icon = rowIcons[row.icon]
              return (
                <button
                  key={row.title}
                  type="button"
                  onClick={() => navigate(row.to)}
                  className={cn(
                    "flex w-full items-center gap-3 border-b border-[#eef1f6] py-3 text-left transition-colors last:border-b-0 hover:bg-[#f8fafc]",
                    i === 0 && "mt-1",
                  )}
                >
                  <Icon className="size-4 shrink-0 text-[#94a3b8]" strokeWidth={1.9} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-[#0f172a]">{row.title}</span>
                    <span className="block truncate text-[12px] text-[#94a3b8]">{row.sub}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-[#cbd5e1]" />
                </button>
              )
            })}
          </div>
        </div>
        <div className="h-4" />
      </Panel>
    </motion.div>
  )
}

/* ------------------------------- call details ------------------------------- */

function CallDetailsPanel({
  detail,
  loading,
}: {
  detail: (CallDetail & { recordingUrl: string | null; conversationId: string | null }) | null
  loading: boolean
}) {
  const [tab, setTab] = useState("Transcript")
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [speed, setSpeed] = useState("1x")
  const [audioSeconds, setAudioSeconds] = useState<number | null>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const recordingUrl = detail?.recordingUrl ?? null

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (playing) void audio.play().catch(() => setPlaying(false))
    else audio.pause()
  }, [playing, recordingUrl])

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = Number.parseFloat(speed)
  }, [speed, recordingUrl])

  useEffect(() => {
    setPlaying(false)
    setProgress(0)
    setAudioSeconds(null)
    setTab("Transcript")
  }, [detail?.phone, detail?.intent, detail?.date, detail?.time])

  if (!detail) {
    return (
      <Panel className="flex min-h-[320px] items-center justify-center p-6 text-center text-[13px] text-[#94a3b8]">
        No calls have been recorded yet.
      </Panel>
    )
  }

  const outcome = outcomeMeta[detail.outcome]
  const playedBars = Math.round((progress / 100) * waveform.length)
  const totalSec = Math.round(audioSeconds ?? detail.durationSec)
  const curSec = Math.round((progress / 100) * totalSec)
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`

  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={motionDelay(1)}>
      <Panel>
        <PanelHeader
          title="Call Details"
          action={
            detail.conversationId ? (
              <Link
                to={`/conversations?id=${detail.conversationId}`}
                className="text-[12.5px] font-medium text-[#2563eb] hover:underline"
              >
                View in Conversation
              </Link>
            ) : undefined
          }
        />

        <div className="px-5">
          {/* Customer */}
          <div className="flex items-start gap-3">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#d5e3fb] text-[15px] font-semibold text-[#2563eb]">
              {initialsOf(detail.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-[#0f172a]">{detail.name}</span>
              <span className="block truncate text-[12.5px] text-[#64748b]">{detail.company}</span>
              <span className="block truncate text-[12.5px] text-[#64748b]">{detail.phone}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-[12.5px] text-[#64748b]">{detail.date}</span>
              <span className="block text-[12.5px] text-[#64748b]">{detail.time}</span>
            </span>
          </div>

          {/* Badges */}
          <div className="mt-3 flex flex-wrap gap-2">
            <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium", outcome.className)}>
              {outcome.label}
            </span>
            <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-medium", intentTones[detail.intentTone])}>
              {detail.intent}
            </span>
          </div>

          {/* Audio player */}
          <div className="mt-4 flex items-center gap-3">
            {recordingUrl && (
              <audio
                ref={audioRef}
                key={recordingUrl}
                src={recordingUrl}
                preload="metadata"
                onLoadedMetadata={(e) =>
                  setAudioSeconds(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : null)
                }
                onTimeUpdate={(e) => {
                  const audio = e.currentTarget
                  if (audio.duration > 0) setProgress((audio.currentTime / audio.duration) * 100)
                }}
                onEnded={() => setPlaying(false)}
                className="hidden"
              />
            )}
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              disabled={!recordingUrl}
              title={recordingUrl ? undefined : loading ? "Loading call…" : "No recording for this call"}
              aria-label={playing ? "Pause recording" : "Play recording"}
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#2563eb] text-white transition-colors hover:bg-[#1d4ed8] disabled:cursor-not-allowed disabled:bg-[#cbd5e1]"
            >
              {playing ? (
                <Pause className="size-4 fill-current" />
              ) : (
                <Play className="size-4 fill-current" />
              )}
            </button>
            <div className="flex h-8 min-w-0 flex-1 items-center gap-[2px]">
              {waveform.map((h, i) => (
                <span
                  key={i}
                  className={cn(
                    "w-[2px] shrink-0 rounded-full transition-colors",
                    i < playedBars ? "bg-[#3b82f6]" : "bg-[#dbe3ee]",
                  )}
                  style={{ height: `${h}px` }}
                />
              ))}
            </div>
            <span className="shrink-0 text-[12px] tabular-nums text-[#64748b]">
              {fmt(curSec)} / {fmt(totalSec)}
            </span>
            <button
              onClick={() => setSpeed((s) => (s === "1x" ? "1.5x" : s === "1.5x" ? "2x" : "1x"))}
              aria-label="Playback speed"
              className="shrink-0 rounded-md border border-[#e2e8f0] px-1.5 py-0.5 text-[11.5px] font-medium text-[#475569] transition-colors hover:bg-[#f8fafc]"
            >
              {speed}
            </button>
          </div>

          {/* Tabs */}
          <div className="mt-4 flex items-center gap-5 border-b border-[#eef1f6]">
            {["Transcript", "AI Summary", "Intent & Insights"].map((t) => (
              <button
                key={t}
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
          <div className="min-h-[236px] pb-5 pt-4">
            {tab === "Transcript" && (
              <div className="space-y-3.5">
                {detail.transcript.length === 0 && (
                  <p className="py-8 text-center text-[12.5px] text-[#94a3b8]">
                    {loading ? "Loading transcript…" : "No transcript is available for this call yet."}
                  </p>
                )}
                {detail.transcript.map((turn, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <span
                      className={cn(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                        turn.from === "customer"
                          ? "bg-[#eff6ff] text-[#2563eb]"
                          : "bg-[#dcfce7] text-[#16a34a]",
                      )}
                    >
                      {turn.from === "customer" ? (
                        <UserRound className="size-4" strokeWidth={2} />
                      ) : (
                        <Bot className="size-4" strokeWidth={2} />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="text-[12.5px] font-semibold text-[#0f172a]">
                          {turn.from === "customer" ? "Customer" : "Voice AI"}
                        </span>
                        <span className="text-[11.5px] text-[#94a3b8]">{turn.time}</span>
                      </span>
                      <span className="mt-0.5 block text-[12.5px] leading-relaxed text-[#475569]">
                        {turn.text}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            )}

            {tab === "AI Summary" && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#0f172a]">
                  <span className="flex size-7 items-center justify-center rounded-full bg-[#faf5ff] text-[#7c3aed]">
                    <Headphones className="size-3.5" />
                  </span>
                  Call Summary
                </div>
                <ul className="space-y-2">
                  {detail.summary.map((line, i) => (
                    <li key={i} className="flex items-start gap-2 text-[12.5px] leading-relaxed text-[#475569]">
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[#16a34a]" />
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {tab === "Intent & Insights" && (
              <div className="space-y-4">
                <div className="space-y-3">
                  {detail.insights.map((row) => (
                    <div key={row.label} className="flex items-center justify-between gap-3">
                      <span className="text-[12.5px] font-medium text-[#64748b]">{row.label}</span>
                      {row.tone ? (
                        <span className={cn("inline-flex max-w-[180px] truncate rounded-full px-2.5 py-0.5 text-[12px] font-medium", row.tone)}>
                          {row.value}
                        </span>
                      ) : (
                        <span className="text-[12.5px] font-medium text-[#0f172a]">{row.value}</span>
                      )}
                    </div>
                  ))}
                </div>
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[#94a3b8]">
                    <Gauge className="size-3.5" /> Topics
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {detail.topics.map((t) => (
                      <span
                        key={t}
                        className="inline-flex rounded-full border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-0.5 text-[12px] font-medium text-[#475569]"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </Panel>
    </motion.div>
  )
}

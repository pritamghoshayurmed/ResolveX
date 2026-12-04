import {
  Bot,
  Database,
  MessageSquare,
  Mic,
  PhoneForwarded,
  Plus,
  ShieldAlert,
  UserCheck,
  Wrench,
  Zap,
} from "lucide-react"
import { cn } from "@/lib/utils"

export type NodeId = "trigger" | "agent" | "knowledge" | "tools" | "guardrails" | "handoff"

export interface ToolCatalogItem {
  id: string
  name: string
  description: string
  category: "CRM" | "Orders" | "Ticketing" | "Developer"
}

export const ENTERPRISE_TOOLS: ToolCatalogItem[] = [
  {
    id: "order_lookup",
    name: "Order Lookup",
    description: "Fetch real-time order status, tracking, and line items.",
    category: "Orders",
  },
  {
    id: "warranty_check",
    name: "Warranty & RMA Check",
    description: "Verify serial numbers, coverage dates, and replacement eligibility.",
    category: "Orders",
  },
  {
    id: "create_ticket",
    name: "Create Support Ticket",
    description: "Open a structured escalation ticket with priority and summary.",
    category: "Ticketing",
  },
  {
    id: "crm_sync",
    name: "CRM Account Lookup",
    description: "Read customer tier, ARR, and account owner from HubSpot/Salesforce.",
    category: "CRM",
  },
  {
    id: "process_refund",
    name: "Refund Eligibility",
    description: "Check refund policy windows and initiate approved refunds.",
    category: "Orders",
  },
  {
    id: "schedule_callback",
    name: "Schedule Callback",
    description: "Book a specialist callback slot on the customer's timezone.",
    category: "Ticketing",
  },
  {
    id: "custom_webhook",
    name: "Custom API Webhook",
    description: "Call an authenticated internal REST endpoint during conversation.",
    category: "Developer",
  },
]

interface AgentCanvasProps {
  mode: "chat" | "voice"
  agentName: string
  modelId: string
  voiceLabel?: string
  languageLabel?: string
  kbCount: number
  toolIds: string[]
  piiRedaction: boolean
  blockedTopicsCount: number
  escalationEnabled: boolean
  transferTarget?: string
  selectedNode: NodeId
  onSelectNode: (node: NodeId) => void
  onOpenAddTool: () => void
}

export function AgentCanvas({
  mode,
  agentName,
  modelId,
  voiceLabel,
  languageLabel,
  kbCount,
  toolIds,
  piiRedaction,
  blockedTopicsCount,
  escalationEnabled,
  transferTarget,
  selectedNode,
  onSelectNode,
  onOpenAddTool,
}: AgentCanvasProps) {
  const modelShort = modelId.includes("sonnet") ? "Claude 3.5 Sonnet" : "Claude 3.5 Haiku"
  const activeToolNames = toolIds
    .map((id) => ENTERPRISE_TOOLS.find((t) => t.id === id)?.name ?? id)
    .slice(0, 3)

  return (
    <div className="relative overflow-hidden rounded-[16px] border border-[#e2e8f0] bg-[#f8fafc] p-5 sm:p-7">
      {/* n8n-style subtle dot grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          backgroundImage: "radial-gradient(#cbd5e1 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      />

      {/* Canvas Toolbar Hint */}
      <div className="relative z-10 mb-6 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#e2e8f0] bg-white/95 px-3 py-1 text-[11.5px] font-medium text-[#475569] shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <span className="size-1.5 rounded-full bg-[#2563eb]" />
          Agent Flow Canvas · Click any node to configure
        </div>

        <button
          type="button"
          onClick={onOpenAddTool}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#dbeafe] bg-white px-3 text-[12px] font-medium text-[#1d4ed8] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:bg-[#eff6ff]"
        >
          <Plus className="size-3.5" />
          Add Tool
        </button>
      </div>

      {/* Node Graph Layout */}
      <div className="relative z-10 mx-auto max-w-[720px]">
        {/* Row 1: Trigger -> Core Agent Brain */}
        <div className="flex flex-col items-center gap-3 md:flex-row md:items-center md:justify-center md:gap-0">
          {/* Trigger Node */}
          <CanvasNode
            id="trigger"
            selected={selectedNode === "trigger"}
            onClick={() => onSelectNode("trigger")}
            icon={mode === "voice" ? Mic : MessageSquare}
            iconBg="bg-[#f1f5f9] text-[#334155]"
            badge="Trigger"
            title={mode === "voice" ? "Inbound Phone Call" : "Inbound Chat Message"}
            subtitle={
              mode === "voice"
                ? `SIP / LiveKit · ${languageLabel ?? "en-US"}`
                : "Web Widget · WhatsApp · Email"
            }
            className="w-full md:w-[240px]"
          />

          {/* Connector: Trigger -> Agent */}
          <div className="flex items-center justify-center md:w-14">
            <div className="h-6 w-px bg-[#94a3b8]/60 md:hidden" />
            <svg
              viewBox="0 0 56 24"
              className="hidden h-6 w-14 text-[#94a3b8] md:block"
              fill="none"
              aria-hidden
            >
              <path
                d="M0 12 H50"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeDasharray="4 3"
              />
              <path d="M46 7 L53 12 L46 17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          {/* Core Agent Brain Node */}
          <CanvasNode
            id="agent"
            selected={selectedNode === "agent"}
            onClick={() => onSelectNode("agent")}
            icon={mode === "voice" ? Zap : Bot}
            iconBg="bg-[#eff6ff] text-[#2563eb]"
            badge="AI Agent"
            badgeTone="blue"
            title={agentName || (mode === "voice" ? "Voice Agent" : "Chat Agent")}
            subtitle={
              mode === "voice"
                ? `${modelShort} · ${voiceLabel ?? "Rachel"}`
                : `${modelShort}`
            }
            className="w-full md:w-[270px]"
          />
        </div>

        {/* Branching Connectors from Agent to Sub-Nodes */}
        <div className="my-1 hidden justify-center md:flex" aria-hidden>
          <svg viewBox="0 0 640 44" className="h-11 w-full max-w-[640px]" fill="none">
            {/* Center stem down from Agent */}
            <path d="M320 0 V18" stroke="#94a3b8" strokeWidth="1.6" />
            {/* Horizontal bus */}
            <path d="M80 18 H560" stroke="#cbd5e1" strokeWidth="1.6" />
            {/* 4 drops */}
            <path d="M80 18 V44" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="3 3" />
            <path d="M240 18 V44" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="3 3" />
            <path d="M400 18 V44" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="3 3" />
            <path d="M560 18 V44" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="3 3" />
            {/* Junction dot */}
            <circle cx="320" cy="18" r="3.5" fill="#2563eb" />
          </svg>
        </div>

        <div className="my-2 flex justify-center md:hidden" aria-hidden>
          <div className="h-5 w-px bg-[#cbd5e1]" />
        </div>

        {/* Row 2: 4 Capability Nodes (Knowledge, Tools, Guardrails, Handoff) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Knowledge Node */}
          <CanvasNode
            id="knowledge"
            selected={selectedNode === "knowledge"}
            onClick={() => onSelectNode("knowledge")}
            icon={Database}
            iconBg="bg-[#eef2ff] text-[#4f46e5]"
            badge="Memory"
            title="Knowledge"
            subtitle={
              kbCount > 0
                ? `${kbCount} ${kbCount === 1 ? "collection" : "collections"} linked`
                : "No knowledge linked"
            }
          />

          {/* Tools Node */}
          <CanvasNode
            id="tools"
            selected={selectedNode === "tools"}
            onClick={() => onSelectNode("tools")}
            icon={Wrench}
            iconBg="bg-[#fff7ed] text-[#ea580c]"
            badge={`${toolIds.length} active`}
            badgeTone={toolIds.length > 0 ? "amber" : "neutral"}
            title="Tools & Actions"
            subtitle={
              activeToolNames.length > 0
                ? activeToolNames.join(", ") + (toolIds.length > 3 ? ` +${toolIds.length - 3}` : "")
                : "Click to attach tools"
            }
            footerAction={
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation()
                  onOpenAddTool()
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.stopPropagation()
                    onOpenAddTool()
                  }
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563eb] hover:underline"
              >
                <Plus className="size-3" />
                Add tool
              </span>
            }
          />

          {/* Guardrails Node */}
          <CanvasNode
            id="guardrails"
            selected={selectedNode === "guardrails"}
            onClick={() => onSelectNode("guardrails")}
            icon={ShieldAlert}
            iconBg="bg-[#fef2f2] text-[#dc2626]"
            badge={piiRedaction ? "PII On" : "Custom"}
            badgeTone={piiRedaction ? "green" : "neutral"}
            title="Guardrails"
            subtitle={`${blockedTopicsCount} blocked ${blockedTopicsCount === 1 ? "topic" : "topics"}`}
          />

          {/* Escalation / Handoff Node */}
          <CanvasNode
            id="handoff"
            selected={selectedNode === "handoff"}
            onClick={() => onSelectNode("handoff")}
            icon={mode === "voice" ? PhoneForwarded : UserCheck}
            iconBg="bg-[#ecfdf5] text-[#059669]"
            badge={escalationEnabled ? "Enabled" : "Off"}
            badgeTone={escalationEnabled ? "green" : "neutral"}
            title={mode === "voice" ? "Call Transfer" : "Human Handoff"}
            subtitle={
              escalationEnabled
                ? transferTarget || "Auto-route on keywords"
                : "Escalation disabled"
            }
          />
        </div>
      </div>
    </div>
  )
}

/* ------------------------------- Node Card -------------------------------- */

function CanvasNode({
  id,
  selected,
  onClick,
  icon: Icon,
  iconBg,
  badge,
  badgeTone = "neutral",
  title,
  subtitle,
  footerAction,
  className,
}: {
  id: NodeId
  selected: boolean
  onClick: () => void
  icon: typeof Bot
  iconBg: string
  badge: string
  badgeTone?: "neutral" | "blue" | "green" | "amber"
  title: string
  subtitle: string
  footerAction?: React.ReactNode
  className?: string
}) {
  const badgeCls = {
    neutral: "bg-[#f1f5f9] text-[#475569]",
    blue: "bg-[#eff6ff] text-[#1d4ed8]",
    green: "bg-[#ecfdf5] text-[#047857]",
    amber: "bg-[#fff7ed] text-[#c2410c]",
  }[badgeTone]

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      data-node={id}
      className={cn(
        "group relative flex flex-col justify-between rounded-[14px] border bg-white p-3.5 text-left transition-all focus:outline-none",
        selected
          ? "border-[#2563eb] shadow-[0_0_0_3px_rgba(37,99,235,0.14),0_8px_20px_-8px_rgba(15,23,42,0.15)]"
          : "border-[#e2e8f0] shadow-[0_1px_3px_rgba(15,23,42,0.05)] hover:border-[#cbd5e1] hover:shadow-[0_6px_16px_-6px_rgba(15,23,42,0.1)]",
        className,
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", iconBg)}>
            <Icon className="size-4" />
          </span>
          <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-medium", badgeCls)}>
            {badge}
          </span>
        </div>

        <h3 className="mt-2.5 truncate text-[13.5px] font-semibold text-[#0f172a]">{title}</h3>
        <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[#64748b]">{subtitle}</p>
      </div>

      {footerAction && <div className="mt-2.5 border-t border-[#f1f5f9] pt-2">{footerAction}</div>}
    </button>
  )
}

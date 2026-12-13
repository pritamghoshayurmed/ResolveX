import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent } from "react"
import {
  Bot,
  CheckCircle2,
  Database,
  GitBranch,
  Maximize2,
  MessageSquare,
  Mic,
  Minus,
  PhoneForwarded,
  Plus,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  Wrench,
  Zap,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { ENTERPRISE_TOOLS, type NodeId } from "./AgentCanvas"

export type CanvasNodeKey = NodeId | `tool:${string}`

interface Point {
  x: number
  y: number
}

interface CanvasNodeDef {
  key: CanvasNodeKey
  x: number
  y: number
  width: number
  icon: typeof Bot
  iconBg: string
  badge: string
  badgeTone: "neutral" | "blue" | "green" | "amber" | "red"
  title: string
  subtitle: string
}

interface EdgeDef {
  id: string
  from: CanvasNodeKey
  to: CanvasNodeKey
  tone?: "default" | "blue" | "green" | "amber"
}

interface WorkflowCanvasProps {
  mode: "chat" | "voice"
  agentName: string
  modelId: string
  voiceLabel?: string
  languageLabel?: string
  kbCount: number
  docCount?: number
  toolIds: string[]
  piiRedaction: boolean
  blockedTopicsCount: number
  escalationEnabled: boolean
  transferTarget?: string
  selectedNode: CanvasNodeKey | null
  onSelectNode: (node: CanvasNodeKey) => void
  onOpenAddTool: () => void
}

const DEFAULT_POSITIONS: Record<string, Point> = {
  trigger: { x: 48, y: 170 },
  agent: { x: 340, y: 155 },
  knowledge: { x: 670, y: 36 },
  guardrails: { x: 670, y: 165 },
  handoff: { x: 670, y: 294 },
  resolved: { x: 960, y: 165 },
}

function getToolDefaultPos(index: number): Point {
  // Place added tool nodes cleanly below the AI Agent node in a neat row
  const col = index % 3
  const row = Math.floor(index / 3)
  return {
    x: 240 + col * 225,
    y: 355 + row * 120,
  }
}

export function WorkflowCanvas({
  mode,
  agentName,
  modelId,
  voiceLabel,
  languageLabel,
  kbCount,
  docCount = 0,
  toolIds,
  piiRedaction,
  blockedTopicsCount,
  escalationEnabled,
  transferTarget,
  selectedNode,
  onSelectNode,
  onOpenAddTool,
}: WorkflowCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [pan, setPan] = useState<Point>({ x: 16, y: 16 })
  const [zoom, setZoom] = useState<number>(1)
  const [positions, setPositions] = useState<Record<string, Point>>(DEFAULT_POSITIONS)

  // Ensure every tool in toolIds has a position
  useEffect(() => {
    setPositions((prev) => {
      let changed = false
      const next = { ...prev }
      toolIds.forEach((id, idx) => {
        const key = `tool:${id}`
        if (!next[key]) {
          next[key] = getToolDefaultPos(idx)
          changed = true
        }
      })
      return changed ? next : prev
    })
  }, [toolIds])

  // Pointer drag state (for panning OR dragging a node)
  const dragRef = useRef<{
    kind: "pan" | "node"
    nodeKey?: string
    startX: number
    startY: number
    originX: number
    originY: number
    moved: boolean
  } | null>(null)

  const handleBackgroundPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      kind: "pan",
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
      moved: false,
    }
  }

  const handleNodePointerDown = (e: ReactPointerEvent<HTMLButtonElement>, key: CanvasNodeKey) => {
    e.stopPropagation()
    if (e.button !== 0) return
    const pos = positions[key] ?? { x: 0, y: 0 }
    dragRef.current = {
      kind: "node",
      nodeKey: key,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    }
    window.addEventListener("pointermove", handleWindowPointerMove)
    window.addEventListener("pointerup", handleWindowPointerUp)
  }

  const handleWindowPointerMove = useCallback(
    (e: PointerEvent) => {
      const drag = dragRef.current
      if (!drag) return
      const dx = e.clientX - drag.startX
      const dy = e.clientY - drag.startY
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        drag.moved = true
      }
      if (drag.kind === "pan") {
        setPan({ x: drag.originX + dx, y: drag.originY + dy })
      } else if (drag.kind === "node" && drag.nodeKey) {
        const nodeKey = drag.nodeKey
        setPositions((prev) => ({
          ...prev,
          [nodeKey]: {
            x: Math.round(drag.originX + dx / zoom),
            y: Math.round(drag.originY + dy / zoom),
          },
        }))
      }
    },
    [zoom],
  )

  const handleWindowPointerUp = useCallback(() => {
    const drag = dragRef.current
    if (drag?.kind === "node" && drag.nodeKey && !drag.moved) {
      onSelectNode(drag.nodeKey as CanvasNodeKey)
    }
    dragRef.current = null
    window.removeEventListener("pointermove", handleWindowPointerMove)
    window.removeEventListener("pointerup", handleWindowPointerUp)
  }, [handleWindowPointerMove, onSelectNode])

  const handleContainerPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.kind !== "pan") return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) drag.moved = true
    setPan({ x: drag.originX + dx, y: drag.originY + dy })
  }

  const handleContainerPointerUp = () => {
    if (dragRef.current?.kind === "pan") {
      dragRef.current = null
    }
  }

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      const delta = e.deltaY < 0 ? 0.08 : -0.08
      setZoom((z) => Math.min(1.5, Math.max(0.55, Number((z + delta).toFixed(2)))))
    }
  }

  const resetView = () => {
    setPan({ x: 16, y: 16 })
    setZoom(1)
  }

  const resetLayout = () => {
    const next: Record<string, Point> = { ...DEFAULT_POSITIONS }
    toolIds.forEach((id, idx) => {
      next[`tool:${id}`] = getToolDefaultPos(idx)
    })
    setPositions(next)
    resetView()
  }

  const modelShort =
    modelId === "platform-default"
      ? "OpenRouter Default"
      : modelId.includes("sonnet")
        ? "Claude 3.5 Sonnet"
        : modelId.includes("gpt-4o")
          ? "GPT-4o Mini"
          : modelId.includes("gemini")
            ? "Gemini 2.5 Flash"
            : modelId.includes("haiku")
              ? "Claude 3.5 Haiku"
              : modelId || "OpenRouter"

  const nodes: CanvasNodeDef[] = useMemo(() => {
    const base: CanvasNodeDef[] = [
      {
        key: "trigger",
        x: positions.trigger?.x ?? 48,
        y: positions.trigger?.y ?? 170,
        width: 224,
        icon: mode === "voice" ? Mic : MessageSquare,
        iconBg: "bg-[#f1f5f9] text-[#334155]",
        badge: "Trigger",
        badgeTone: "neutral",
        title: mode === "voice" ? "Inbound Call" : "Inbound Message",
        subtitle:
          mode === "voice"
            ? `LiveKit SIP · ${languageLabel ?? "en-US"}`
            : "Web Chat · WhatsApp · Email",
      },
      {
        key: "agent",
        x: positions.agent?.x ?? 340,
        y: positions.agent?.y ?? 155,
        width: 248,
        icon: mode === "voice" ? Zap : Bot,
        iconBg: "bg-[#eff6ff] text-[#2563eb]",
        badge: "AI Agent",
        badgeTone: "blue",
        title: agentName || (mode === "voice" ? "Voice Agent" : "Chat Agent"),
        subtitle:
          mode === "voice"
            ? `${modelShort} · ${voiceLabel ?? "Rachel"}`
            : `${modelShort}`,
      },
      {
        key: "knowledge",
        x: positions.knowledge?.x ?? 670,
        y: positions.knowledge?.y ?? 36,
        width: 224,
        icon: Database,
        iconBg: "bg-[#eef2ff] text-[#4f46e5]",
        badge: "Memory",
        badgeTone: kbCount > 0 ? "blue" : "neutral",
        title: "Knowledge Base",
        subtitle:
          docCount > 0
            ? `${docCount} ${docCount === 1 ? "doc" : "docs"} · ${kbCount} ${kbCount === 1 ? "collection" : "collections"}`
            : kbCount > 0
              ? `${kbCount} ${kbCount === 1 ? "collection" : "collections"} attached`
              : "Click to link docs",
      },
      {
        key: "guardrails",
        x: positions.guardrails?.x ?? 670,
        y: positions.guardrails?.y ?? 165,
        width: 224,
        icon: ShieldAlert,
        iconBg: "bg-[#fef2f2] text-[#dc2626]",
        badge: piiRedaction ? "PII On" : "Custom",
        badgeTone: piiRedaction ? "green" : "amber",
        title: "Guardrails",
        subtitle: `${blockedTopicsCount} blocked ${blockedTopicsCount === 1 ? "topic" : "topics"}`,
      },
      {
        key: "handoff",
        x: positions.handoff?.x ?? 670,
        y: positions.handoff?.y ?? 294,
        width: 224,
        icon: mode === "voice" ? PhoneForwarded : UserCheck,
        iconBg: "bg-[#ecfdf5] text-[#059669]",
        badge: escalationEnabled ? "Branch" : "Off",
        badgeTone: escalationEnabled ? "green" : "neutral",
        title: mode === "voice" ? "Call Transfer" : "Human Handoff",
        subtitle: escalationEnabled
          ? transferTarget || "Route on keywords"
          : "Escalation disabled",
      },
      {
        key: "resolved" as CanvasNodeKey,
        x: positions.resolved?.x ?? 960,
        y: positions.resolved?.y ?? 165,
        width: 190,
        icon: CheckCircle2,
        iconBg: "bg-[#ecfdf5] text-[#059669]",
        badge: "Output",
        badgeTone: "green",
        title: "Resolved",
        subtitle: "Response & audit logged",
      },
    ]

    const toolNodes: CanvasNodeDef[] = toolIds.map((id, idx) => {
      const tool = ENTERPRISE_TOOLS.find((t) => t.id === id)
      const key = `tool:${id}` as CanvasNodeKey
      const pos = positions[key] ?? getToolDefaultPos(idx)
      return {
        key,
        x: pos.x,
        y: pos.y,
        width: 205,
        icon: Wrench,
        iconBg: "bg-[#fff7ed] text-[#ea580c]",
        badge: tool?.category ?? "Tool",
        badgeTone: "amber",
        title: tool?.name ?? id,
        subtitle: tool?.description ?? "Custom tool action",
      }
    })

    return [...base, ...toolNodes]
  }, [
    positions,
    mode,
    languageLabel,
    agentName,
    modelShort,
    voiceLabel,
    kbCount,
    docCount,
    piiRedaction,
    blockedTopicsCount,
    escalationEnabled,
    transferTarget,
    toolIds,
  ])

  const edges: EdgeDef[] = useMemo(() => {
    const list: EdgeDef[] = [
      { id: "e-trig-agent", from: "trigger", to: "agent", tone: "blue" },
      { id: "e-agent-kb", from: "agent", to: "knowledge", tone: "blue" },
      { id: "e-agent-guard", from: "agent", to: "guardrails", tone: "default" },
      { id: "e-agent-handoff", from: "agent", to: "handoff", tone: "green" },
      { id: "e-guard-res", from: "guardrails", to: "resolved" as CanvasNodeKey, tone: "green" },
    ]
    toolIds.forEach((id) => {
      list.push({
        id: `e-agent-tool-${id}`,
        from: "agent",
        to: `tool:${id}`,
        tone: "amber",
      })
    })
    return list
  }, [toolIds])

  const nodeMap = useMemo(
    () => Object.fromEntries(nodes.map((n) => [n.key, n])),
    [nodes],
  )

  return (
    <div
      ref={containerRef}
      onPointerDown={handleBackgroundPointerDown}
      onPointerMove={handleContainerPointerMove}
      onPointerUp={handleContainerPointerUp}
      onWheel={handleWheel}
      className="relative h-[calc(100dvh-180px)] min-h-[560px] w-full cursor-grab select-none overflow-hidden rounded-[16px] border border-[#e2e8f0] bg-[#f8fafc] active:cursor-grabbing"
    >
      {/* Infinite-feel Dot Grid */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: "radial-gradient(#cbd5e1 1.15px, transparent 1.15px)",
          backgroundSize: `${22 * zoom}px ${22 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      />

      {/* Top-Left Floating Toolbar */}
      <div
        className="absolute left-4 top-4 z-20 flex flex-wrap items-center gap-2"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onOpenAddTool}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0f172a] px-3.5 text-[12.5px] font-medium text-white shadow-[0_4px_12px_rgba(15,23,42,0.18)] transition-colors hover:bg-[#1e293b]"
        >
          <Plus className="size-3.5" />
          Add Tool Node
        </button>

        <div className="hidden items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white/95 px-3 py-1.5 text-[11.5px] font-medium text-[#64748b] shadow-sm backdrop-blur-sm sm:inline-flex">
          <GitBranch className="size-3.5 text-[#2563eb]" />
          Drag nodes to arrange · Click to configure
        </div>
      </div>

      {/* Transformed Canvas Stage */}
      <div
        className="absolute inset-0 origin-top-left"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        {/* SVG Bezier Wires */}
        <svg
          className="pointer-events-none absolute left-0 top-0 overflow-visible"
          width="1600"
          height="1000"
          fill="none"
          aria-hidden
        >
          {edges.map((edge) => {
            const fromNode = nodeMap[edge.from]
            const toNode = nodeMap[edge.to]
            if (!fromNode || !toNode) return null

            const isToolEdge = edge.to.startsWith("tool:")
            const x1 = isToolEdge ? fromNode.x + fromNode.width / 2 : fromNode.x + fromNode.width
            const y1 = isToolEdge ? fromNode.y + 92 : fromNode.y + 46
            const x2 = isToolEdge ? toNode.x + toNode.width / 2 : toNode.x
            const y2 = isToolEdge ? toNode.y : toNode.y + 46

            const path = isToolEdge
              ? `M ${x1} ${y1} C ${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`
              : `M ${x1} ${y1} C ${x1 + 55} ${y1}, ${x2 - 55} ${y2}, ${x2} ${y2}`

            const stroke =
              edge.tone === "blue"
                ? "#3b82f6"
                : edge.tone === "amber"
                  ? "#f97316"
                  : edge.tone === "green"
                    ? "#10b981"
                    : "#94a3b8"

            return (
              <g key={edge.id}>
                <path
                  d={path}
                  stroke={stroke}
                  strokeOpacity="0.45"
                  strokeWidth="2"
                  strokeDasharray={isToolEdge ? "5 4" : undefined}
                />
                <circle cx={x1} cy={y1} r="3.5" fill={stroke} />
                <circle cx={x2} cy={y2} r="3.5" fill={stroke} />
              </g>
            )
          })}
        </svg>

        {/* Draggable Nodes */}
        {nodes.map((node) => {
          const isSelected = selectedNode === node.key
          const isOutput = node.key === ("resolved" as CanvasNodeKey)
          const Icon = node.icon
          const badgeCls = {
            neutral: "bg-[#f1f5f9] text-[#475569]",
            blue: "bg-[#eff6ff] text-[#1d4ed8]",
            green: "bg-[#ecfdf5] text-[#047857]",
            amber: "bg-[#fff7ed] text-[#c2410c]",
            red: "bg-[#fef2f2] text-[#b91c1c]",
          }[node.badgeTone]

          return (
            <button
              key={node.key}
              type="button"
              onPointerDown={(e) => handleNodePointerDown(e, node.key)}
              style={{
                left: node.x,
                top: node.y,
                width: node.width,
              }}
              className={cn(
                "absolute cursor-grab rounded-[14px] border bg-white p-3.5 text-left transition-shadow active:cursor-grabbing",
                isSelected
                  ? "z-10 border-[#2563eb] shadow-[0_0_0_3px_rgba(37,99,235,0.16),0_12px_24px_-10px_rgba(15,23,42,0.2)]"
                  : "border-[#e2e8f0] shadow-[0_2px_6px_rgba(15,23,42,0.06)] hover:border-[#cbd5e1] hover:shadow-[0_8px_20px_-8px_rgba(15,23,42,0.12)]",
                isOutput && "pointer-events-auto opacity-95",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg",
                    node.iconBg,
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-medium", badgeCls)}>
                  {node.badge}
                </span>
              </div>
              <h3 className="mt-2.5 truncate text-[13.5px] font-semibold text-[#0f172a]">
                {node.title}
              </h3>
              <p className="mt-0.5 line-clamp-1 text-[11.5px] text-[#64748b]">{node.subtitle}</p>
            </button>
          )
        })}
      </div>

      {/* Bottom-Left Zoom & Reset Controls */}
      <div
        className="absolute bottom-4 left-4 z-20 flex items-center gap-1 rounded-xl border border-[#e2e8f0] bg-white/95 p-1 shadow-[0_4px_12px_rgba(15,23,42,0.08)] backdrop-blur-sm"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.1).toFixed(2))))}
          aria-label="Zoom out"
          className="flex size-7.5 items-center justify-center rounded-lg text-[#475569] hover:bg-[#f1f5f9]"
        >
          <Minus className="size-3.5" />
        </button>
        <span className="min-w-[44px] text-center font-mono text-[11.5px] font-medium text-[#334155]">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
          aria-label="Zoom in"
          className="flex size-7.5 items-center justify-center rounded-lg text-[#475569] hover:bg-[#f1f5f9]"
        >
          <Plus className="size-3.5" />
        </button>
        <div className="mx-0.5 h-4 w-px bg-[#e2e8f0]" />
        <button
          type="button"
          onClick={resetView}
          title="Center view"
          aria-label="Center view"
          className="flex size-7.5 items-center justify-center rounded-lg text-[#475569] hover:bg-[#f1f5f9]"
        >
          <Maximize2 className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={resetLayout}
          title="Reset node layout"
          aria-label="Reset node layout"
          className="flex size-7.5 items-center justify-center rounded-lg text-[#475569] hover:bg-[#f1f5f9]"
        >
          <RotateCcw className="size-3.5" />
        </button>
      </div>
    </div>
  )
}

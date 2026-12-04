import { useMemo, useState } from "react"
import { Check, Code2, Copy, RefreshCw, Settings2 } from "lucide-react"
import { motion } from "framer-motion"
import { IntegrationIcon } from "@/components/integrations/IntegrationIcon"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import type { IntegrationIconKey } from "@/data/integrationsDetail"
import { cn } from "@/lib/utils"

/* ---------------------------------- types ---------------------------------- */

type GroupFilter = "all" | "channels" | "data"

interface CoreIntegration {
  id: string
  name: string
  kindLabel: string
  group: "channels" | "data"
  description: string
  icon: IntegrationIconKey
  defaultConnected?: boolean
  defaultSynced?: string
}

const CORE_INTEGRATIONS: CoreIntegration[] = [
  {
    id: "whatsapp",
    name: "WhatsApp",
    kindLabel: "Channel",
    group: "channels",
    description: "Receive and reply to customer messages from WhatsApp Business.",
    icon: "whatsapp",
    defaultConnected: true,
    defaultSynced: "Synced 5m ago",
  },
  {
    id: "gmail",
    name: "Email (Gmail)",
    kindLabel: "Channel",
    group: "channels",
    description: "Convert inbound support emails into tracked conversations.",
    icon: "gmail",
    defaultConnected: true,
    defaultSynced: "Synced 12m ago",
  },
  {
    id: "postgresql",
    name: "PostgreSQL",
    kindLabel: "Database",
    group: "data",
    description: "Look up customer accounts, orders, and billing status in real time.",
    icon: "postgres",
    defaultConnected: true,
    defaultSynced: "Synced 1h ago",
  },
  {
    id: "notion",
    name: "Notion",
    kindLabel: "Database",
    group: "data",
    description: "Sync internal playbooks and documentation into your workspace.",
    icon: "notion",
    defaultConnected: false,
  },
  {
    id: "hubspot",
    name: "HubSpot",
    kindLabel: "CRM",
    group: "data",
    description: "Sync contacts, companies, and support ticket history.",
    icon: "hubspot",
    defaultConnected: false,
  },
  {
    id: "salesforce",
    name: "Salesforce",
    kindLabel: "CRM",
    group: "data",
    description: "Link enterprise customer records and escalate cases seamlessly.",
    icon: "salesforce",
    defaultConnected: false,
  },
]

/* ----------------------------------- page ---------------------------------- */

export function Integrations() {
  const [filter, setFilter] = useState<GroupFilter>("all")
  const [connectedIds, setConnectedIds] = useState<string[]>(() =>
    CORE_INTEGRATIONS.filter((i) => i.defaultConnected).map((i) => i.id),
  )
  const [syncTimes, setSyncTimes] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      CORE_INTEGRATIONS.filter((i) => i.defaultSynced).map((i) => [i.id, i.defaultSynced!]),
    ),
  )
  const [autoSyncMap, setAutoSyncMap] = useState<Record<string, boolean>>({})

  const [configuring, setConfiguring] = useState<CoreIntegration | null>(null)
  const [apiModalOpen, setApiModalOpen] = useState(false)
  const [copiedEndpoint, setCopiedEndpoint] = useState(false)

  const isConnected = (id: string) => connectedIds.includes(id)

  const connect = (id: string) => {
    setConnectedIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
    setSyncTimes((prev) => ({ ...prev, [id]: "Synced just now" }))
    setAutoSyncMap((prev) => ({ ...prev, [id]: true }))
  }

  const disconnect = (id: string) => {
    setConnectedIds((prev) => prev.filter((x) => x !== id))
    if (configuring?.id === id) setConfiguring(null)
  }

  const syncNow = (id: string) => {
    setSyncTimes((prev) => ({ ...prev, [id]: "Synced just now" }))
  }

  const visibleIntegrations = useMemo(() => {
    const filtered =
      filter === "all"
        ? CORE_INTEGRATIONS
        : CORE_INTEGRATIONS.filter((item) => item.group === filter)

    // Show connected integrations first for clarity
    return [...filtered].sort((a, b) => Number(isConnected(b.id)) - Number(isConnected(a.id)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, connectedIds])

  const filterTabs: { key: GroupFilter; label: string; count: number }[] = [
    { key: "all", label: "All", count: CORE_INTEGRATIONS.length },
    {
      key: "channels",
      label: "Channels",
      count: CORE_INTEGRATIONS.filter((i) => i.group === "channels").length,
    },
    {
      key: "data",
      label: "Database & CRM",
      count: CORE_INTEGRATIONS.filter((i) => i.group === "data").length,
    },
  ]

  const webhookUrl = "https://api.resolvex.io/v1/webhooks/inbound"

  const copyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl)
      setCopiedEndpoint(true)
      setTimeout(() => setCopiedEndpoint(false), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-6 sm:px-6">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 pb-6">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0f172a]">
            Integrations
          </h1>
          <p className="mt-1 text-[13.5px] text-[#64748b]">
            Connect your messaging channels, databases, and CRM in one place.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setApiModalOpen(true)}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-3.5 text-[13px] font-medium text-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:bg-[#f8fafc] hover:text-[#0f172a]"
        >
          <Code2 className="size-3.5 text-[#2563eb]" />
          Webhooks &amp; API
        </button>
      </header>

      {/* Simple Filter Pills */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 rounded-xl border border-[#e2e8f0] bg-white p-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          role="tablist"
          aria-label="Filter integrations"
        >
          {filterTabs.map((t) => {
            const active = filter === t.key
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(t.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                  active
                    ? "bg-[#0f172a] text-white"
                    : "text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f172a]",
                )}
              >
                {t.label}
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold leading-none tabular-nums",
                    active ? "bg-white/15 text-white" : "bg-[#f1f5f9] text-[#64748b]",
                  )}
                >
                  {t.count}
                </span>
              </button>
            )
          })}
        </div>

        <p className="text-[12.5px] text-[#64748b] tabular-nums">
          {connectedIds.length} of {CORE_INTEGRATIONS.length} connected
        </p>
      </div>

      {/* Clean 3-Column Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleIntegrations.map((item, idx) => {
          const connected = isConnected(item.id)
          const syncedText = syncTimes[item.id] ?? "Synced recently"

          return (
            <motion.article
              key={item.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.03 }}
              className={cn(
                "flex flex-col justify-between rounded-[14px] border bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-[0_6px_20px_-6px_rgba(15,23,42,0.1)]",
                connected ? "border-[#dbeafe]" : "border-[#e8ebf1]",
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <IntegrationIcon name={item.icon} className="size-10 shrink-0" />
                    <div className="min-w-0">
                      <h2 className="truncate text-[14.5px] font-semibold text-[#0f172a]">
                        {item.name}
                      </h2>
                      <span className="text-[11.5px] font-medium text-[#64748b]">
                        {item.kindLabel}
                      </span>
                    </div>
                  </div>

                  {connected ? (
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#ecfdf5] px-2.5 py-0.5 text-[11px] font-medium text-[#047857]">
                      <span className="size-1.5 rounded-full bg-[#10b981]" />
                      Connected
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] font-medium text-[#64748b]">
                      Available
                    </span>
                  )}
                </div>

                <p className="mt-3 text-[13px] leading-relaxed text-[#475569]">
                  {item.description}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#f1f5f9] pt-3.5">
                {connected ? (
                  <>
                    <span className="truncate text-[11.5px] text-[#94a3b8]">{syncedText}</span>
                    <button
                      type="button"
                      onClick={() => setConfiguring(item)}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[12px] font-medium text-[#334155] transition-colors hover:bg-[#f8fafc] hover:text-[#0f172a]"
                    >
                      <Settings2 className="size-3.5 text-[#64748b]" />
                      Configure
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-[11.5px] text-[#94a3b8]">Ready to connect</span>
                    <button
                      type="button"
                      onClick={() => connect(item.id)}
                      className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-[#2563eb] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
                    >
                      Connect
                    </button>
                  </>
                )}
              </div>
            </motion.article>
          )
        })}
      </div>

      {/* Configure Integration Dialog */}
      <Dialog
        open={configuring !== null}
        onOpenChange={(open) => !open && setConfiguring(null)}
      >
        <DialogContent
          title={configuring ? `Configure ${configuring.name}` : "Configure integration"}
          description={configuring?.description}
          className="max-w-md"
        >
          {configuring && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-[#e8ebf1] bg-[#fafbfc] p-4">
                <div>
                  <p className="text-[13px] font-semibold text-[#0f172a]">Automatic sync</p>
                  <p className="text-[12px] text-[#64748b]">
                    Keep messages and records updated in real time
                  </p>
                </div>
                <Switch
                  checked={autoSyncMap[configuring.id] ?? true}
                  onCheckedChange={(checked) =>
                    setAutoSyncMap((prev) => ({ ...prev, [configuring.id]: checked }))
                  }
                  aria-label={`Toggle automatic sync for ${configuring.name}`}
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#e8ebf1] px-4 py-3 text-[12.5px]">
                <span className="text-[#64748b]">
                  {syncTimes[configuring.id] ?? "Synced recently"}
                </span>
                <button
                  type="button"
                  onClick={() => syncNow(configuring.id)}
                  className="inline-flex items-center gap-1.5 font-medium text-[#2563eb] hover:text-[#1d4ed8]"
                >
                  <RefreshCw className="size-3.5" />
                  Sync now
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => disconnect(configuring.id)}
                  className="inline-flex h-9 items-center rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 text-[12.5px] font-medium text-[#dc2626] transition-colors hover:bg-[#fee2e2]"
                >
                  Disconnect
                </button>
                <button
                  type="button"
                  onClick={() => setConfiguring(null)}
                  className="inline-flex h-9 items-center rounded-lg bg-[#0f172a] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#1e293b]"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Webhooks & API Dialog */}
      <Dialog open={apiModalOpen} onOpenChange={setApiModalOpen}>
        <DialogContent
          title="Webhooks & Custom API"
          description="Send customer events or ticket updates directly into your Resolve X workspace."
          className="max-w-lg"
        >
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                Inbound Webhook Endpoint
              </label>
              <div className="flex items-center gap-2 rounded-lg border border-[#e2e8f0] bg-[#fafbfc] p-2">
                <code className="min-w-0 flex-1 truncate px-1.5 font-mono text-[12px] text-[#0f172a]">
                  {webhookUrl}
                </code>
                <button
                  type="button"
                  onClick={() => void copyWebhook()}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[#e2e8f0] bg-white px-2.5 text-[12px] font-medium text-[#334155] hover:bg-[#f8fafc]"
                >
                  {copiedEndpoint ? (
                    <>
                      <Check className="size-3.5 text-[#16a34a]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5 text-[#64748b]" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[#e8ebf1] bg-[#fafbfc] p-4 text-[12.5px] leading-relaxed text-[#475569]">
              Include your workspace{" "}
              <code className="font-mono text-[#0f172a]">X-ResolveX-Signature</code> header on all{" "}
              <code className="font-mono text-[#0f172a]">POST</code> payloads.
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setApiModalOpen(false)}
                className="inline-flex h-9 items-center rounded-lg bg-[#0f172a] px-4 text-[13px] font-medium text-white hover:bg-[#1e293b]"
              >
                Close
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

import { useEffect, useMemo, useState } from "react"
import { Check, Code2, Copy, Info, KeyRound, Loader2, Settings2 } from "lucide-react"
import { motion } from "framer-motion"
import { useNavigate } from "react-router-dom"
import { IntegrationIcon } from "@/components/integrations/IntegrationIcon"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/components/ui/toast"
import { useAuth } from "@/auth/AuthProvider"
import type { IntegrationIconKey } from "@/data/integrationsDetail"
import { errorMessage, getSettingsSection, updateSettingsSection } from "@/lib/api"
import { API_BASE } from "@/lib/http"
import { cn, formatDate } from "@/lib/utils"

/** Stored per integration in the workspace's "integrations" settings section. */
interface IntegrationState {
  connected: boolean
  auto_sync: boolean
  connected_at: string | null
  connected_by: string | null
}

const SETTINGS_SECTION = "integrations"

function readState(values: Record<string, unknown>): Record<string, IntegrationState> {
  const result: Record<string, IntegrationState> = {}
  for (const [id, raw] of Object.entries(values)) {
    if (raw && typeof raw === "object") {
      const v = raw as Partial<IntegrationState>
      result[id] = {
        connected: v.connected === true,
        auto_sync: v.auto_sync !== false,
        connected_at: typeof v.connected_at === "string" ? v.connected_at : null,
        connected_by: typeof v.connected_by === "string" ? v.connected_by : null,
      }
    }
  }
  return result
}

/* ---------------------------------- types ---------------------------------- */

type GroupFilter = "all" | "channels" | "data"

interface CoreIntegration {
  id: string
  name: string
  kindLabel: string
  group: "channels" | "data"
  description: string
  icon: IntegrationIconKey
}

const CORE_INTEGRATIONS: CoreIntegration[] = [
  {
    id: "whatsapp",
    name: "WhatsApp",
    kindLabel: "Channel",
    group: "channels",
    description: "Receive and reply to customer messages from WhatsApp Business.",
    icon: "whatsapp",
  },
  {
    id: "gmail",
    name: "Email (Gmail)",
    kindLabel: "Channel",
    group: "channels",
    description: "Convert inbound support emails into tracked conversations.",
    icon: "gmail",
  },
  {
    id: "postgresql",
    name: "PostgreSQL",
    kindLabel: "Database",
    group: "data",
    description: "Look up customer accounts, orders, and billing status in real time.",
    icon: "postgres",
  },
  {
    id: "notion",
    name: "Notion",
    kindLabel: "Database",
    group: "data",
    description: "Sync internal playbooks and documentation into your workspace.",
    icon: "notion",
  },
  {
    id: "hubspot",
    name: "HubSpot",
    kindLabel: "CRM",
    group: "data",
    description: "Sync contacts, companies, and support ticket history.",
    icon: "hubspot",
  },
  {
    id: "salesforce",
    name: "Salesforce",
    kindLabel: "CRM",
    group: "data",
    description: "Link enterprise customer records and escalate cases seamlessly.",
    icon: "salesforce",
  },
]

/* ----------------------------------- page ---------------------------------- */

export function Integrations() {
  const { user, can } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const canManage = can("settings:manage")
  const [filter, setFilter] = useState<GroupFilter>("all")
  const [states, setStates] = useState<Record<string, IntegrationState>>({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [savingId, setSavingId] = useState<string | null>(null)

  const [configuring, setConfiguring] = useState<CoreIntegration | null>(null)
  const [apiModalOpen, setApiModalOpen] = useState(false)
  const [copiedEndpoint, setCopiedEndpoint] = useState(false)

  useEffect(() => {
    let cancelled = false
    getSettingsSection(SETTINGS_SECTION)
      .then((data) => {
        if (!cancelled) setStates(readState(data.values))
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(errorMessage(error))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const connectedIds = CORE_INTEGRATIONS.filter((i) => states[i.id]?.connected).map((i) => i.id)
  const isConnected = (id: string) => states[id]?.connected === true

  /** Saves one integration's state; the section is shallow-merged server-side. */
  const save = async (id: string, next: IntegrationState, message: string) => {
    setSavingId(id)
    try {
      const data = await updateSettingsSection(SETTINGS_SECTION, { [id]: next })
      setStates(readState(data.values))
      toast({ title: message, variant: "success" })
      return true
    } catch (error) {
      toast({ title: "Could not save the integration", description: errorMessage(error), variant: "error" })
      return false
    } finally {
      setSavingId(null)
    }
  }

  const connect = (item: CoreIntegration) =>
    void save(
      item.id,
      { connected: true, auto_sync: true, connected_at: new Date().toISOString(), connected_by: user.full_name },
      `${item.name} connected`,
    )

  const disconnect = async (item: CoreIntegration) => {
    const ok = await save(
      item.id,
      { connected: false, auto_sync: false, connected_at: null, connected_by: null },
      `${item.name} disconnected`,
    )
    if (ok) setConfiguring(null)
  }

  const setAutoSync = (item: CoreIntegration, autoSync: boolean) => {
    const current = states[item.id]
    if (!current) return
    void save(item.id, { ...current, auto_sync: autoSync }, autoSync ? "Automatic sync on" : "Automatic sync off")
  }

  const visibleIntegrations = useMemo(() => {
    const filtered =
      filter === "all"
        ? CORE_INTEGRATIONS
        : CORE_INTEGRATIONS.filter((item) => item.group === filter)

    // Show connected integrations first for clarity
    return [...filtered].sort((a, b) => Number(isConnected(b.id)) - Number(isConnected(a.id)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, states])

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

  const apiBaseUrl = `${API_BASE || window.location.origin}/v1`

  const copyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(apiBaseUrl)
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
          {loading ? "Loading…" : `${connectedIds.length} of ${CORE_INTEGRATIONS.length} connected`}
        </p>
      </div>

      {loadError && (
        <p className="mb-4 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[12.5px] text-[#dc2626]">
          {loadError}
        </p>
      )}

      {/* Clean 3-Column Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleIntegrations.map((item, idx) => {
          const connected = isConnected(item.id)
          const state = states[item.id]
          const connectedText = state?.connected_at
            ? `Connected ${formatDate(state.connected_at)}${state.connected_by ? ` by ${state.connected_by}` : ""}`
            : "Connected"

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
                    <span className="truncate text-[11.5px] text-[#94a3b8]">{connectedText}</span>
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
                    <span className="text-[11.5px] text-[#94a3b8]">
                      {canManage ? "Ready to connect" : "Ask an admin to connect"}
                    </span>
                    <button
                      type="button"
                      onClick={() => connect(item)}
                      disabled={!canManage || loading || savingId === item.id}
                      className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#1d4ed8] disabled:opacity-50"
                    >
                      {savingId === item.id && <Loader2 className="size-3.5 animate-spin" />}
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
                  checked={states[configuring.id]?.auto_sync ?? true}
                  disabled={!canManage || savingId === configuring.id}
                  onCheckedChange={(checked) => setAutoSync(configuring, checked)}
                  ariaLabel={`Toggle automatic sync for ${configuring.name}`}
                />
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#e8ebf1] px-4 py-3 text-[12.5px] leading-relaxed text-[#64748b]">
                <Info className="mt-0.5 size-3.5 shrink-0 text-[#2563eb]" />
                <span>
                  {states[configuring.id]?.connected_at
                    ? `Connected on ${formatDate(states[configuring.id]?.connected_at)}${
                        states[configuring.id]?.connected_by ? ` by ${states[configuring.id]?.connected_by}` : ""
                      }. `
                    : ""}
                  This connection and its settings are saved for your workspace. Live syncing with{" "}
                  {configuring.name} needs its provider credentials and isn't running yet.
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => void disconnect(configuring)}
                  disabled={!canManage || savingId === configuring.id}
                  className="inline-flex h-9 items-center rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 text-[12.5px] font-medium text-[#dc2626] transition-colors hover:bg-[#fee2e2] disabled:opacity-50"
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
          description="Call the ResolveX API from your own systems, and receive events through signed webhooks."
          className="max-w-lg"
        >
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[#475569]">
                API base URL
              </label>
              <div className="flex items-center gap-2 rounded-lg border border-[#e2e8f0] bg-[#fafbfc] p-2">
                <code className="min-w-0 flex-1 truncate px-1.5 font-mono text-[12px] text-[#0f172a]">
                  {apiBaseUrl}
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

            <div className="space-y-2 rounded-xl border border-[#e8ebf1] bg-[#fafbfc] p-4 text-[12.5px] leading-relaxed text-[#475569]">
              <p>
                <span className="font-semibold text-[#0f172a]">Authenticate:</span> exchange an API key for a
                15-minute access token, then send it as{" "}
                <code className="font-mono text-[#0f172a]">Authorization: Bearer &lt;token&gt;</code>.
              </p>
              <pre className="overflow-x-auto rounded-lg bg-[#0f172a] p-3 font-mono text-[11.5px] leading-relaxed text-[#e2e8f0]">
                {`curl -X POST ${apiBaseUrl}/auth/api-token \\\n  -H "X-API-Key: rx_live_..."`}
              </pre>
              <p>
                <span className="font-semibold text-[#0f172a]">Webhooks:</span> every delivery carries{" "}
                <code className="font-mono text-[#0f172a]">X-ResolveX-Signature: t=…,v1=…</code>, an HMAC-SHA256 of{" "}
                <code className="font-mono text-[#0f172a]">t + "." + body</code> with your endpoint's signing secret.
              </p>
            </div>

            <div className="flex justify-between gap-2">
              <button
                type="button"
                onClick={() => navigate("/settings?section=api")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3.5 text-[13px] font-medium text-[#334155] hover:bg-[#f8fafc]"
              >
                <KeyRound className="size-3.5 text-[#7c3aed]" />
                Manage API keys &amp; webhooks
              </button>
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

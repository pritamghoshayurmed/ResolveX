import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react"
import { AlertTriangle, Check, Copy, KeyRound, Loader2, MoreVertical, Plus, Webhook, Zap } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown"
import { useToast } from "@/components/ui/toast"
import {
  createApiKey,
  createWebhook,
  deleteWebhook,
  errorMessage,
  listApiKeys,
  listWebhookEventTypes,
  listWebhooks,
  revokeApiKey,
  rollWebhookSecret,
  rotateApiKey,
  testWebhook,
  updateWebhook,
} from "@/lib/api"
import type { ApiKey, Webhook as WebhookEndpoint, WebhookEventType } from "@/lib/api-types"
import { cn, formatDate, formatTimestamp } from "@/lib/utils"

const inputCls =
  "h-10 w-full rounded-[10px] border border-[#e8ebf1] bg-white px-3 text-[13px] text-[#0f172a] shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none transition-colors placeholder:text-[#94a3b8] focus:border-[#c7d7f5] focus:ring-2 focus:ring-[#2563eb]/15"

function Block({ title, sub, action, children }: { title: string; sub?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="border-b border-[#eef1f6] px-6 py-6 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[14.5px] font-bold tracking-[-0.01em] text-[#0f172a]">{title}</h3>
          {sub && <p className="mt-0.5 text-[12px] text-[#94a3b8]">{sub}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </div>
  )
}

function webhookHealth(w: WebhookEndpoint): { label: string; tone: "green" | "red" | "gray" | "orange" } {
  if (w.status === "disabled") return { label: "Disabled", tone: "gray" }
  if (!w.last_delivery_at) return { label: "No deliveries yet", tone: "gray" }
  if (w.failure_streak > 0) return { label: `Failing (${w.failure_streak})`, tone: "red" }
  return { label: "Healthy", tone: "green" }
}

/** Settings → API Keys & Webhooks, backed by /v1/api-keys and /v1/webhooks. */
export function ApiAccessSection({ createKeySignal, canManage }: { createKeySignal: number; canManage: boolean }) {
  const { toast } = useToast()
  const [keys, setKeys] = useState<ApiKey[] | null>(null)
  const [webhooks, setWebhooks] = useState<WebhookEndpoint[] | null>(null)
  const [eventTypes, setEventTypes] = useState<WebhookEventType[]>([])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState<string | null>(null)
  const [createKeyOpen, setCreateKeyOpen] = useState(false)
  const [addWebhookOpen, setAddWebhookOpen] = useState(false)
  const [secret, setSecret] = useState<{ title: string; description: string; value: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const [k, w, types] = await Promise.all([listApiKeys(), listWebhooks(), listWebhookEventTypes()])
      setKeys(k)
      setWebhooks(w)
      setEventTypes(types)
      setError("")
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [])

  useEffect(() => {
    if (canManage) void load()
  }, [canManage, load])

  useEffect(() => {
    if (createKeySignal > 0) setCreateKeyOpen(true)
  }, [createKeySignal])

  const run = async (id: string, action: () => Promise<void>) => {
    setBusy(id)
    try {
      await action()
      await load()
    } catch (e) {
      toast({ title: "Something went wrong", description: errorMessage(e), variant: "error" })
    } finally {
      setBusy(null)
    }
  }

  const copy = (value: string, what: string) => {
    void navigator.clipboard
      ?.writeText(value)
      .then(() => toast({ title: `${what} copied`, variant: "success" }))
      .catch(() => undefined)
  }

  if (!canManage) {
    return (
      <div className="px-6 py-10 text-center text-[13px] text-[#64748b]">
        Only members who can manage settings can see API keys and webhooks.
      </div>
    )
  }

  return (
    <>
      {error && (
        <p className="mx-6 mt-5 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[12.5px] text-[#dc2626]">
          {error}
        </p>
      )}

      <Block
        title="API Keys"
        sub="Exchange a key at POST /v1/auth/api-token for a 15-minute access token. Keys act with their creator's role."
      >
        <div className="space-y-2">
          {keys === null && !error && (
            <p className="flex items-center gap-2 py-3 text-[12.5px] text-[#94a3b8]">
              <Loader2 className="size-4 animate-spin" /> Loading keys…
            </p>
          )}
          {keys?.length === 0 && (
            <p className="rounded-[12px] border border-dashed border-[#e2e8f0] px-4 py-5 text-center text-[12.5px] text-[#94a3b8]">
              No API keys yet. Use “Generate New Key” to create one.
            </p>
          )}
          {keys?.map((k) => (
            <div
              key={k.id}
              className={cn(
                "flex flex-wrap items-center gap-3 rounded-[12px] border border-[#e8ebf1] bg-[#fbfcfe] px-4 py-3",
                k.status === "revoked" && "opacity-60",
              )}
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#faf5ff] text-[#7c3aed]">
                <KeyRound className="size-4" strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="truncate text-[13px] font-semibold text-[#0f172a]">{k.name}</span>
                  <span className="shrink-0 font-mono text-[11.5px] text-[#64748b]">{k.masked_key}</span>
                </span>
                <span className="mt-0.5 block truncate text-[11.5px] text-[#94a3b8]">
                  {k.rotated_at ? "Rotated" : "Created"} {formatDate(k.rotated_at ?? k.created_at)}
                  {k.created_by_name ? ` by ${k.created_by_name}` : ""}
                  {" · "}
                  {k.last_used_at ? `last used ${formatTimestamp(k.last_used_at)}` : "never used"}
                </span>
              </span>
              <Badge tone={k.status === "active" ? "green" : "red"} dot>
                {k.status === "active" ? "Active" : "Revoked"}
              </Badge>
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`Actions for ${k.name}`}
                  disabled={busy === k.id}
                  className="flex size-7 items-center justify-center rounded-lg text-[#94a3b8] transition-colors hover:bg-[#f1f5f9] hover:text-[#475569] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]/40"
                >
                  {busy === k.id ? <Loader2 className="size-4 animate-spin" /> : <MoreVertical className="size-4" />}
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem
                    onSelect={() =>
                      void run(k.id, async () => {
                        const result = await rotateApiKey(k.id)
                        setSecret({
                          title: `${k.name} rotated`,
                          description: "The old key stopped working. Copy the new key now: it won't be shown again.",
                          value: result.key,
                        })
                      })
                    }
                  >
                    {k.status === "active" ? "Rotate key" : "Reactivate with a new key"}
                  </DropdownMenuItem>
                  {k.status === "active" && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onSelect={() =>
                          void run(k.id, async () => {
                            if (!window.confirm(`Revoke “${k.name}”? Anything using it will stop working immediately.`)) return
                            await revokeApiKey(k.id)
                            toast({ title: "API key revoked", description: k.name, variant: "success" })
                          })
                        }
                        className="text-[#dc2626] data-[highlighted]:bg-[#fef2f2] data-[highlighted]:text-[#dc2626]"
                      >
                        Revoke key
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </div>
      </Block>

      <Block
        title="Webhooks"
        sub="ResolveX POSTs signed JSON events to your endpoints and retries failures for about 7 hours."
        action={
          <button
            type="button"
            onClick={() => setAddWebhookOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[12.5px] font-medium text-[#334155] transition-colors hover:bg-[#f8fafc]"
          >
            <Plus className="size-3.5 text-[#64748b]" />
            Add Endpoint
          </button>
        }
      >
        <div className="space-y-2">
          {webhooks?.length === 0 && (
            <p className="rounded-[12px] border border-dashed border-[#e2e8f0] px-4 py-5 text-center text-[12.5px] text-[#94a3b8]">
              No webhook endpoints yet.
            </p>
          )}
          {webhooks?.map((wh) => {
            const health = webhookHealth(wh)
            return (
              <div key={wh.id} className="rounded-[12px] border border-[#e8ebf1] bg-[#fbfcfe] px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#eff6ff] text-[#2563eb]">
                    <Webhook className="size-4" strokeWidth={2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-[12.5px] font-semibold text-[#0f172a]">{wh.url}</span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-[#94a3b8]">
                      {wh.events.includes("*") ? "All events" : wh.events.join(", ")}
                      {wh.description ? ` · ${wh.description}` : ""}
                    </span>
                  </span>
                  <Badge tone={health.tone} dot>
                    {health.label}
                  </Badge>
                  <button
                    type="button"
                    disabled={busy === wh.id || wh.status === "disabled"}
                    onClick={() =>
                      void run(wh.id, async () => {
                        const result = await testWebhook(wh.id)
                        toast(
                          result.ok
                            ? { title: "Test event delivered", description: `HTTP ${result.status_code} in ${result.duration_ms} ms`, variant: "success" }
                            : { title: "Test event failed", description: result.error ?? "Unknown error", variant: "error" },
                        )
                      })
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[12.5px] font-medium text-[#334155] transition-colors hover:bg-[#f8fafc] disabled:opacity-50"
                  >
                    {busy === wh.id ? <Loader2 className="size-3.5 animate-spin" /> : <Zap className="size-3.5 text-[#64748b]" />}
                    Test
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      aria-label={`Actions for ${wh.url}`}
                      className="flex size-7 items-center justify-center rounded-lg text-[#94a3b8] transition-colors hover:bg-[#f1f5f9] hover:text-[#475569] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]/40"
                    >
                      <MoreVertical className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem
                        onSelect={() =>
                          void run(wh.id, async () => {
                            await updateWebhook(wh.id, { status: wh.status === "active" ? "disabled" : "active" })
                          })
                        }
                      >
                        {wh.status === "active" ? "Disable endpoint" : "Enable endpoint"}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() =>
                          void run(wh.id, async () => {
                            const result = await rollWebhookSecret(wh.id)
                            setSecret({
                              title: "New signing secret",
                              description: "Update your endpoint to verify with this secret. It won't be shown again.",
                              value: result.secret,
                            })
                          })
                        }
                      >
                        Roll signing secret
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onSelect={() =>
                          void run(wh.id, async () => {
                            if (!window.confirm(`Delete the endpoint ${wh.url}?`)) return
                            await deleteWebhook(wh.id)
                            toast({ title: "Webhook endpoint deleted", variant: "success" })
                          })
                        }
                        className="text-[#dc2626] data-[highlighted]:bg-[#fef2f2] data-[highlighted]:text-[#dc2626]"
                      >
                        Delete endpoint
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                {wh.last_error && wh.failure_streak > 0 && (
                  <p className="mt-2 flex items-center gap-1.5 pl-12 text-[11.5px] text-[#dc2626]">
                    <AlertTriangle className="size-3.5 shrink-0" />
                    {wh.last_error}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </Block>

      <CreateKeyDialog
        open={createKeyOpen}
        onOpenChange={setCreateKeyOpen}
        onCreated={(name, value) => {
          void load()
          setSecret({
            title: `${name} created`,
            description: "Copy this key now and store it securely. It won't be shown again.",
            value,
          })
        }}
      />
      <AddWebhookDialog
        open={addWebhookOpen}
        onOpenChange={setAddWebhookOpen}
        eventTypes={eventTypes}
        onCreated={(value) => {
          void load()
          setSecret({
            title: "Webhook endpoint added",
            description: "Verify deliveries with this signing secret. It won't be shown again.",
            value,
          })
        }}
      />
      <Dialog open={secret !== null} onOpenChange={(open) => !open && setSecret(null)}>
        <DialogContent title={secret?.title ?? ""} description={secret?.description} className="max-w-lg">
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-lg border border-[#e2e8f0] bg-[#fafbfc] p-2">
              <code className="min-w-0 flex-1 break-all px-1.5 font-mono text-[12px] text-[#0f172a]">{secret?.value}</code>
              <button
                type="button"
                onClick={() => secret && copy(secret.value, "Secret")}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-[#e2e8f0] bg-white px-2.5 text-[12px] font-medium text-[#334155] hover:bg-[#f8fafc]"
              >
                <Copy className="size-3.5 text-[#64748b]" />
                Copy
              </button>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSecret(null)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0f172a] px-4 text-[13px] font-medium text-white hover:bg-[#1e293b]"
              >
                <Check className="size-3.5" />
                I've saved it
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function CreateKeyDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (name: string, key: string) => void
}) {
  const [name, setName] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (open) {
      setName("")
      setError("")
    }
  }, [open])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setError("Give the key a name, like “Zapier” or “Production server”.")
      return
    }
    setSaving(true)
    try {
      const result = await createApiKey(name.trim())
      onOpenChange(false)
      onCreated(result.api_key.name, result.key)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Generate API key" description="Name the key after where it will be used." className="max-w-md">
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            autoFocus
            placeholder="e.g. Production server"
            aria-label="Key name"
            className={inputCls}
          />
          {error && <p className="text-[12.5px] text-[#dc2626]">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="inline-flex h-9 items-center rounded-lg border border-[#e2e8f0] bg-white px-3.5 text-[13px] font-medium text-[#334155] hover:bg-[#f8fafc]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[13px] font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-60"
            >
              {saving && <Loader2 className="size-3.5 animate-spin" />}
              Generate key
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function AddWebhookDialog({
  open,
  onOpenChange,
  eventTypes,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  eventTypes: WebhookEventType[]
  onCreated: (secret: string) => void
}) {
  const [url, setUrl] = useState("")
  const [description, setDescription] = useState("")
  const [events, setEvents] = useState<string[]>(["ticket.created"])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (open) {
      setUrl("")
      setDescription("")
      setEvents(["ticket.created"])
      setError("")
    }
  }, [open])

  const all = events.includes("*")
  const toggle = (type: string) =>
    setEvents((current) => (current.includes(type) ? current.filter((t) => t !== type) : [...current.filter((t) => t !== "*"), type]))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!url.trim()) {
      setError("Enter the URL that should receive events.")
      return
    }
    if (events.length === 0) {
      setError("Pick at least one event.")
      return
    }
    setSaving(true)
    setError("")
    try {
      const result = await createWebhook({ url: url.trim(), description: description.trim() || undefined, events })
      onOpenChange(false)
      onCreated(result.secret)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const categories = [...new Set(eventTypes.map((t) => t.category))]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Add webhook endpoint" description="Choose which events to send to your URL." className="max-w-lg">
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            autoFocus
            placeholder="https://example.com/webhooks/resolvex"
            aria-label="Endpoint URL"
            className={cn(inputCls, "font-mono text-[12.5px]")}
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={200}
            placeholder="Description (optional)"
            aria-label="Description"
            className={inputCls}
          />
          <div className="max-h-[260px] space-y-3 overflow-y-auto rounded-[12px] border border-[#e8ebf1] p-3">
            <label className="flex items-center gap-2 text-[12.5px] font-semibold text-[#0f172a]">
              <input
                type="checkbox"
                checked={all}
                onChange={() => setEvents(all ? [] : ["*"])}
                className="size-3.5 accent-[#2563eb]"
              />
              All events
            </label>
            {categories.map((category) => (
              <div key={category}>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">{category}</p>
                {eventTypes
                  .filter((t) => t.category === category)
                  .map((t) => (
                    <label key={t.type} className="flex items-start gap-2 py-1 text-[12.5px] text-[#334155]">
                      <input
                        type="checkbox"
                        checked={all || events.includes(t.type)}
                        disabled={all}
                        onChange={() => toggle(t.type)}
                        className="mt-0.5 size-3.5 accent-[#2563eb]"
                      />
                      <span>
                        <code className="font-mono text-[12px] text-[#0f172a]">{t.type}</code>
                        <span className="block text-[11.5px] text-[#94a3b8]">{t.description}</span>
                      </span>
                    </label>
                  ))}
              </div>
            ))}
          </div>
          {error && <p className="text-[12.5px] text-[#dc2626]">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="inline-flex h-9 items-center rounded-lg border border-[#e2e8f0] bg-white px-3.5 text-[13px] font-medium text-[#334155] hover:bg-[#f8fafc]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-[13px] font-medium text-white hover:bg-[#1d4ed8] disabled:opacity-60"
            >
              {saving && <Loader2 className="size-3.5 animate-spin" />}
              Add endpoint
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

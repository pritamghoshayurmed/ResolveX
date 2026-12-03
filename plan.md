# ResolveX Backend Implementation Plan

Multi-tenant AI customer-support SaaS: a configurable **chat agent** embedded on customer
websites, a configurable **voice agent** backed by LiveKit Cloud + Twilio, and a
**human inbox** for critical escalations.

## Locked decisions

| Area | Decision |
| --- | --- |
| Voice transport | LiveKit Cloud (WebRTC + SIP) |
| Telephony | Twilio numbers/trunks connected to LiveKit SIP |
| Provider keys | Platform-owned (one set of LLM/STT/TTS/AWS keys for all tenants) |
| Agent cardinality | Exactly **one chat agent** and **one voice agent** per organization |
| Escalation | AI-first; critical/low-confidence/explicit request cases go to human inbox |
| Chat channel | Website widget only (no WhatsApp/Meta) |
| File storage | AWS S3 |
| Usage/billing | Usage tracking first; no Stripe integration in this phase |
| Embeddings | AWS Bedrock Titan Text Embeddings V2 |
| Vector store | AWS S3 Vectors (vectors) + Postgres (documents/chunks metadata) |
| Chat LLM | AWS Bedrock (model id configurable), called through LangGraph/LangChain |
| Auth | Reuse `services/accounts` JWT (Ed25519) + RBAC + org tenancy |
| Database | Existing Neon/Postgres; support tables with `org_id` + RLS |

## 1. Architecture

```
Dashboard ───────────────┐
Website widget ──────────┤
PSTN ─ Twilio → LiveKit ─┤
                         ▼
             services/support (FastAPI)
             ├─ agents + versions + publish/toggle
             ├─ knowledge bases + ingestion status
             ├─ tools + guardrails config
             ├─ widgets + public session/chat API
             ├─ conversations/messages/handoffs/calls
             ├─ usage events + summaries
             └─ internal API for voice worker
                   │                       │
          Redis (queues/cache/SSE)     Postgres (metadata, RLS)
                   │                       │
          services/runtime (arq)      AWS: Bedrock, S3, S3 Vectors
          ├─ KB ingestion
          ├─ chat runs (LangGraph)
          ├─ summaries + usage rollups
          └─ outbound webhooks

             services/voice (livekit-agents worker)
             ├─ reads runtime config from support internal API
             ├─ Deepgram STT / Bedrock LLM / ElevenLabs TTS
             ├─ tool calls (KB search, ticket, transfer)
             └─ posts call events/transcripts to support
```

### Service boundaries

- `services/accounts` — existing auth, orgs, RBAC. Unchanged.
- `services/support` — control plane + public widget API + internal voice API.
- `services/runtime` — async workers (ingestion, chat runs, rollups, webhooks).
  Phase 1 may execute chat inline; the module boundary stays so it can move.
- `services/voice` — LiveKit agent worker process (not FastAPI).

All services share one Postgres database. Each service owns its tables and uses a
separate Alembic version table (`support_alembic_version`). No cross-service Python
imports; support reads accounts tables through SQL (users, memberships, roles,
permissions, organizations) and caches role→permission sets in Redis.

## 2. Data model

All tenant tables carry `org_id` and get an RLS policy using the existing
`current_org_id()` function pattern from
`Backend/services/accounts/alembic/versions/0002_tenant_rls.py`.

| Group | Tables | Notes |
| --- | --- | --- |
| Agent config | `agents`, `agent_versions` | One agent per `(org_id, type)`; versions immutable |
| Widget | `widgets` | Public key, allowed origins, appearance; one per agent |
| Knowledge | `knowledge_bases`, `kb_documents`, `kb_chunks` | Chunk text in Postgres; vectors in S3 Vectors |
| Conversations | `contacts`, `conversations`, `messages`, `handoffs` | Human inbox reads these |
| Voice | `calls` | LiveKit room/job ids, transcript summary, recording URL |
| Tools | `tools` | UI-configured HTTP tools, encrypted credentials |
| Usage | `usage_events` | `chat_message`, `voice_minute`, `llm_token`, `embedding_token` |

Key rules:

- `agents.draft_config` is editable. Publishing freezes it into `agent_versions.config`
  and sets `published_version_id`. Runtime always pins a version.
- `agents.status` is `draft | active | paused | archived`; the UI toggle maps to
  `active`/`paused`. Only the published version is served to live traffic.
- `kb_chunks.vector_id` is the key used in S3 Vectors metadata and deletion.
- `messages` stores citations, tool calls, token counts, latency, and model id.
- `usage_events` is append-only; summaries are aggregated on read first, then rolled up
  daily when volume grows.

## 3. Agent configuration contract

The UI tabs in `frontend/src/data/agentsDetail.ts` map directly to this JSON:

```jsonc
{
  "identity": { "name": "", "role": "", "company": "" },
  "instructions": { "system_prompt": "", "tone": "", "first_message": "", "fallback_message": "" },
  "model": { "provider": "bedrock", "model_id": "", "temperature": 0.3, "max_output_tokens": 800 },
  "knowledge": { "kb_ids": [], "top_k": 5, "score_threshold": 0.5 },
  "tools": { "enabled_tool_ids": [], "require_confirmation": [] },
  "guardrails": { "pii_redaction": true, "blocked_topics": [], "escalation_rules": [] },
  "chat": { "suggested_messages": [], "welcome_message": "" },
  "voice": {
    "language": "en-IN",
    "stt": { "provider": "deepgram", "model": "nova-3" },
    "tts": { "provider": "elevenlabs", "voice_id": "" },
    "turn_detection": "semantic",
    "interruption": true,
    "recording": { "enabled": false, "consent_message": "" },
    "max_duration_sec": 900,
    "transfer": { "mode": "sip_refer", "destination": "" }
  },
  "escalation": {
    "triggers": ["explicit_request", "low_confidence", "negative_sentiment"],
    "handoff_message": ""
  }
}
```

Validation is Pydantic-first; unknown fields are rejected so the API stays aligned with
the UI.

## 4. Chat runtime (LangGraph)

```
load config → input guardrail → retrieve KB → generate → output guardrail
   → persist message → escalate? → usage event
```

- Retrieval: embed the user query with Bedrock Titan, query S3 Vectors filtered by
  `org_id` + bound `kb_ids`, return top-k chunks with metadata.
- Generation: `ChatBedrockConverse` with the published agent config.
- Conversation history comes from `messages`; a rolling summary replaces old turns after
  a configurable threshold.
- Tool loop supports configured HTTP tools and built-ins (`handoff`, `create_ticket`,
  `lookup_contact`). Tool execution uses allowlisted domains, timeouts, and size limits.
- Guardrails: blocked-topic checks, PII redaction, max turns/tokens, low-confidence
  fallback, and escalation triggers.
- Streaming: the public API exposes SSE (`GET /v1/public/chat/stream`). Phase 1 may return
  a complete message; the event contract is stable so streaming can be added without a
  client change.

Escalation creates a `handoffs` row and marks the conversation `handed_off`. The human
inbox endpoints let an agent list, accept, reply to, and resolve the conversation.
While a conversation is handed off, the AI does not answer.

## 5. Voice runtime (LiveKit Cloud + Twilio)

```
Twilio number → LiveKit SIP trunk → room → voice worker
consent → greeting → VAD/turn detection → STT → LLM → TTS
→ tools / transfer / end → post-call summary + usage
```

- Inbound: LiveKit SIP dispatch rule maps the org phone number to the voice agent name.
- Outbound: support API creates a LiveKit room and a SIP participant.
- Test call: support creates a room and returns a short-lived participant token to the
  dashboard; the worker joins the same room. No PSTN.
- Worker metadata: `{org_id, agent_id, agent_version_id, call_id, channel}`.
- Worker fetches the immutable config from `GET /internal/agents/{version_id}/runtime-config`.
- Transfer: SIP REFER to the configured number in Phase 1; warm transfer into a LiveKit
  room later.
- Recording: LiveKit Egress to S3, only when consent is enabled; transcript summary is
  stored on the `calls` row.
- Target first-audio latency: < 1.2s. Stream STT/LLM/TTS, use one AWS/LiveKit region.

## 6. Embeddable widget

```html
<script src="https://cdn.resolvex.app/widget.js" data-key="pk_live_xxx" async></script>
```

Flow:

1. `widget.js` injects a launcher + iframe and calls the public session endpoint.
2. `POST /v1/public/widget/session` validates `Origin` against `widgets.allowed_origins`,
   widget status, and quotas; creates/reuses a contact and conversation; returns a
   short-lived widget JWT plus public config.
3. Chat messages use the widget JWT. The server enforces org/widget/conversation scope,
   message limits, idempotency, and rate limits.
4. Rotating a widget key invalidates old sessions. Test and live keys share the same flow.

## 7. API surface

| Area | Endpoints |
| --- | --- |
| Agents | `GET/POST /v1/agents`, `GET /v1/agents/{id}`, `PATCH /v1/agents/{id}/config`, `POST /v1/agents/{id}/publish`, `POST /v1/agents/{id}/rollback/{version}`, `POST /v1/agents/{id}/toggle`, `GET /v1/agents/{id}/versions` |
| Widgets | `GET/POST /v1/widgets`, `PATCH /v1/widgets/{id}`, `POST /v1/widgets/{id}/rotate-key` |
| Public widget | `GET /v1/public/widget/config`, `POST /v1/public/widget/session`, `GET/POST /v1/public/chat/messages`, `GET /v1/public/chat/stream` |
| Knowledge | `GET/POST /v1/knowledge-bases`, `POST /v1/knowledge-bases/{id}/documents`, `POST /v1/documents/{id}/index`, `GET /v1/documents/{id}`, `POST /v1/knowledge-bases/{id}/search` |
| Tools | `GET/POST /v1/tools`, `PATCH /v1/tools/{id}`, `POST /v1/tools/{id}/test` |
| Conversations | `GET /v1/conversations`, `GET /v1/conversations/{id}`, `POST /v1/conversations/{id}/takeover`, `POST /v1/conversations/{id}/reply`, `POST /v1/conversations/{id}/resolve` |
| Voice | `POST /v1/voice/sessions`, `POST /v1/voice/outbound-calls`, `GET /v1/calls`, `POST /v1/voice/webhooks/livekit` |
| Usage | `GET /v1/usage` |
| Internal | `GET /internal/agents/{version_id}/runtime-config`, `POST /internal/calls/events` (service token) |

All dashboard endpoints require the existing permissions `ai_agents.view/manage`,
`kb.view/manage`, `conversations.view/manage`, `calls.view/manage`, `analytics.view`.
Public widget endpoints require no user auth but require a valid widget session.

## 8. Security and tenancy

- Reuse the accounts Ed25519 JWT + JWKS. `org_id` and `role_id` come only from the token.
- RLS on every support tenant table; app DB role must not be the table owner.
- Encrypt tool credentials/API secrets with a platform key; never return plaintext.
- Widget public keys are identifiers, not secrets. Widget JWTs are short-lived and scoped.
- Origin allowlist + dynamic CORS + `frame-ancestors` for the widget iframe.
- SSRF protections for URL ingestion and HTTP tools: allowlist, DNS/IP checks, no
  redirects to private ranges, response size/time limits.
- Treat retrieved content as untrusted; keep system instructions separate; allowlist tools.
- Redact PII in logs; recording requires explicit consent; support org data deletion.
- Rate limits per org, widget, session, and IP; idempotency keys on message creation.
- Audit agent publishes, key rotations, credential changes, and handoffs.

## 9. Jobs, observability, billing

- Redis + arq for ingestion, chat runs, summaries, rollups, webhooks.
- Transactional outbox for reliable events and outbound webhooks (HMAC signed).
- Structured logs (existing `resolvex_common.logging`), request IDs, OpenTelemetry spans
  per chat/voice turn, Sentry, LLM cost/latency metrics, retrieval hit rate.
- Usage events are written synchronously and aggregated by `GET /v1/usage`; the worker
  adds daily rollups. Quotas are enforced against plan limits before starting runs/calls.

## 10. Phases

**Phase 0 — foundation (in progress)**
- `services/support` scaffold, config, DB models, session, auth dependency, RLS migration.
- Shared helpers: token verification, DB context, encryption, AWS adapters.
- Env contract for AWS/LiveKit/Twilio/Redis.

**Phase 1 — agent control plane**
- Agents CRUD, draft config, versions, publish/rollback, toggle.
- Widget CRUD + key rotation + allowed origins.
- Agent runtime config endpoint for the voice worker.

**Phase 2 — chat + widget MVP**
- Public session, message persistence, LangGraph retrieval/generation, usage events.
- `widget.js` + iframe client.
- Human handoff records + inbox endpoints.

**Phase 3 — knowledge base + RAG**
- Document upload/text ingestion, chunking, Titan embeddings, S3 Vectors upsert/query.
- Indexing status, reindex, retrieval debug endpoint.

**Phase 4 — voice MVP**
- LiveKit test call token, room creation, worker config fetch, call records.
- Twilio + LiveKit SIP inbound/outbound, recording, post-call summary.

**Phase 5 — tools, guardrails, analytics**
- HTTP tools + built-in actions, guardrails, escalation rules.
- Daily usage/metrics rollups, agent/call analytics, quota enforcement.

**Phase 6 — hardening**
- Load tests, cost controls, PII/retention workflows, webhooks, runbooks.

## 11. Required credentials (Backend/.env)

```env
# Support service
INTERNAL_SERVICE_TOKEN=
ENCRYPTION_KEY=
WIDGET_SESSION_SECRET=
WIDGET_SESSION_TTL_SECONDS=3600

# AWS (Bedrock, S3, S3 Vectors)
AWS_REGION=ap-south-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_SESSION_TOKEN=
BEDROCK_LLM_MODEL_ID=
BEDROCK_EMBEDDING_MODEL_ID=amazon.titan-embed-text-v2:0
BEDROCK_EMBEDDING_DIMENSIONS=1024
S3_BUCKET=
S3_VECTOR_BUCKET=
S3_VECTOR_INDEX=kb-chunks

# LiveKit Cloud
LIVEKIT_URL=wss://<project>.livekit.cloud
LIVEKIT_API_KEY=
LIVEKIT_API_SECRET=
LIVEKIT_AGENT_NAME=resolvex-voice

# Twilio / LiveKit SIP
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
TWILIO_SIP_TRUNK_SID=

# Voice providers
DEEPGRAM_API_KEY=
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
```

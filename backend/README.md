# ResolveX Backend

Java 25 · Spring Boot 4.2 · Spring Cloud Gateway · PostgreSQL · Kafka · Claude (Anthropic Java SDK)

Microservice backend for the ResolveX multi-tenant AI customer-support platform. The REST shapes match
`frontend/src/lib/api-types.ts` and `frontend/src/lib/support-types.ts` (snake_case JSON), so the
frontend's mock functions in `lib/api.ts` / `lib/support-api.ts` can be replaced with real calls one by one.

## Architecture

```
                        ┌──────────────── gateway :8000 ────────────────┐
 Dashboard (Vite) ─────►│ routes /v1/** · CORS · blocks /internal/**     │
 Website widget.js ────►└──┬──────┬────────┬──────────┬────────┬──────┬─┘
 LiveKit webhooks ─────►   │      │        │          │        │      │
                     accounts  agent  knowledge  conversation voice analytics
                      :8101   :8102    :8103       :8104      :8105   :8106
                        │       │        │           │          │       │
                        └───────┴────────┴─────┬─────┴──────────┴───────┘
                                   Kafka (KRaft) — outbox → topics → consumers
                        Postgres: one database per service (Flyway migrations)
```

| Service | Owns | Notes |
|---|---|---|
| **gateway** | routing, CORS | Spring Cloud Gateway (WebFlux). Never forwards `/internal/**`. |
| **accounts-service** | users, organizations, roles & permissions, members, departments, invitations, settings, audit log | Issues RS256 access tokens (15 min) + rotating refresh tokens (httpOnly cookie, reuse detection). Publishes JWKS at `/.well-known/jwks.json`. Stores the audit log from every service. |
| **agent-service** | chat & voice agents, immutable versions, publish/rollback/toggle, widgets | One chat + one voice agent per org, auto-provisioned on `organization.created`. Strict config validation (unknown fields rejected). |
| **knowledge-service** | knowledge bases, documents, chunks, vectors | Kafka ingestion worker: fetch (SSRF-safe) → extract (PDF/HTML/text) → chunk → embed → index. pgvector HNSW search. |
| **conversation-service** | contacts, conversations, messages, handoffs, tickets, public widget API | Claude chat runtime with RAG + tools, guardrails, human inbox, SSE push to widgets, serves `/widget.js`. |
| **voice-service** | calls, phone numbers, LiveKit rooms/dispatch/SIP | Control plane for voice; API for the media worker (see below). |
| **analytics-service** | usage events, daily rollups | Consumes usage + conversation + call events; serves `/v1/usage` and daily series. |
| **libs/common** | shared kernel | Error envelope, JWT resource-server security, permission checks, outbox + relay, idempotent consumers, agent config contract. |

### Design choices

- **Database per service.** Services never read each other's tables; they talk over `/internal/**` HTTP (shared service token) or Kafka events.
- **Transactional outbox.** State changes and their events commit in one DB transaction (`outbox_events`); a relay ships them to Kafka with `FOR UPDATE SKIP LOCKED`, so replicas can relay concurrently. Consumers are idempotent (`processed_events` or natural keys); failing records retry with backoff and land on `<topic>-dlt`.
- **Zero-trust auth.** Every service verifies the JWT itself (JWKS from accounts-service); tenant (`org_id`) and permissions come only from the token. Every query is scoped by `org_id`.
- **No DB transaction held during slow I/O** (LLM calls, embeddings, URL fetches); each step commits on its own.
- **JDBC, not JPA.** Explicit SQL via `JdbcClient` keeps JSONB, pgvector and multi-table reads predictable.

## Run it

### Everything in Docker

```bash
cd backend
cp .env.example .env        # optional: add ANTHROPIC_API_KEY etc.
docker compose up -d --build
# with a local LiveKit server for voice:
docker compose --profile voice up -d --build
```

Gateway on http://localhost:8000 (the frontend's Vite proxy already sends `/v1` there). Postgres is on
host port 5433, Kafka on 9094.

### Services from source (IDE / terminal)

```bash
docker compose up -d postgres kafka                     # or bring your own
./mvnw -q package -DskipTests
export DB_PORT=5433 KAFKA_BOOTSTRAP_SERVERS=localhost:9094
java -jar services/accounts-service/target/app.jar      # repeat per service, plus gateway
```

PostgreSQL **without pgvector** works too: start knowledge-service with `VECTOR_STORE=array` (exact
dot-product scan over `real[]`; fine for development and small knowledge bases).

### Smoke test

```bash
G=http://localhost:8000
curl -s -c jar -X POST $G/v1/auth/signup -H 'Content-Type: application/json' \
  -d '{"full_name":"Ada","email":"ada@example.com","password":"supersecret1","organization_name":"Acme"}'
# → access_token; default roles, department, knowledge base and draft agents are provisioned via Kafka
```

## Chat runtime (Claude)

`conversation-service` calls Claude through the official **Anthropic Java SDK** with a manual tool loop:

1. persist the visitor message (PII-redacted, idempotent on `client_message_id`)
2. if a human owns the conversation → AI stays silent
3. guardrails: blocked topics, escalation keywords → handoff
4. retrieve from the agent's knowledge bases (knowledge-service)
5. Claude with tools `search_knowledge`, `create_ticket`, `handoff_to_human` (strict schemas)
6. persist reply with citations, token counts and latency; emit usage

| `LLM_PROVIDER` | Backend |
|---|---|
| `anthropic` | Claude API, `ANTHROPIC_API_KEY` |
| `bedrock` | Claude on Amazon Bedrock (Mantle endpoint), AWS credentials; model ids get the `anthropic.` prefix |
| `offline` | No LLM: answers with the best knowledge-base passage, still supports handoff (dev/demo) |
| `auto` (default) | `anthropic` if `ANTHROPIC_API_KEY` is set, else `offline` |

The default model is `claude-opus-5-5` (overridable per agent in `model.model_id`), effort `medium`
(`LLM_EFFORT`). Sampling parameters are not sent (current models reject them; the UI's `temperature` is
kept but ignored). On the Claude API, server-side refusal fallbacks are enabled. The system prompt is a
stable, cache-controlled prefix; retrieved passages ride on the user turn inside `<knowledge>` tags and
are treated as data.

Embeddings: `EMBEDDING_PROVIDER=bedrock` uses Amazon Titan Text Embeddings V2 (1024 dims). The default
`local` provider is a deterministic lexical hashing embedder so everything runs without credentials.

## Voice

voice-service is the **control plane**; audio flows through LiveKit (WebRTC for browser test calls, SIP
via Twilio for phone calls). The real-time media worker (STT → LLM → TTS) is a separate process.
**LiveKit's agents framework exists only for Python and Node.js**, so the worker is not part of this Java
codebase. It integrates through this contract (internal token):

| Worker call | Purpose |
|---|---|
| `POST /internal/calls/inbound {room, from_number, to_number}` | inbound PSTN call → resolves tenant by dialled number, creates the call, returns `CallRuntime` (published agent config) |
| `GET /internal/calls/by-room/{room}/runtime` | test/outbound calls (room created by voice-service, worker dispatched as `LIVEKIT_AGENT_NAME`) |
| `POST /internal/calls/{id}/events` | `answered`, `transcript`, `transferred`, `ended`, `recording` |
| `POST /internal/calls/{id}/search {query}` | knowledge search scoped to the call's tenant |

Dashboard: `POST /v1/voice/sessions` (browser test call token), `POST /v1/voice/outbound-calls`
(needs `LIVEKIT_SIP_OUTBOUND_TRUNK_ID`), `GET /v1/calls`, `/v1/voice/numbers`. LiveKit webhooks
(`/v1/voice/webhooks/livekit`) are signature-verified and close out calls and meter voice minutes.

## API map

| Area | Endpoints |
|---|---|
| Auth | `POST /v1/auth/{signup,login,refresh,logout,switch-org}`, `GET /v1/auth/me` |
| Org | `GET/PATCH /v1/organization`, `GET /v1/organization/plan`, `GET /v1/settings`, `GET/PATCH /v1/settings/{section}` |
| Team | `GET /v1/team/overview`, `GET /v1/team/members`, `PATCH/DELETE /v1/team/members/{id}`, `GET/POST /v1/roles`, `DELETE /v1/roles/{id}`, `GET /v1/permissions`, `GET/POST /v1/departments`, `DELETE /v1/departments/{id}`, `GET/POST /v1/invitations`, `POST /v1/invitations/{id}/approve`, `DELETE /v1/invitations/{id}`, `POST /v1/invitations/accept`, `GET /v1/audit-logs` |
| Agents | `GET/POST /v1/agents`, `GET /v1/agents/{id}`, `PATCH /v1/agents/{id}/config`, `POST /v1/agents/{id}/publish`, `POST /v1/agents/{id}/rollback/{version}`, `POST /v1/agents/{id}/toggle`, `GET /v1/agents/{id}/versions`, `GET /v1/tools`, `GET/POST /v1/widgets`, `PATCH /v1/widgets/{id}`, `POST /v1/widgets/{id}/rotate-key` |
| Knowledge | `GET/POST /v1/knowledge-bases`, `GET/PATCH/DELETE /v1/knowledge-bases/{id}`, `GET/POST /v1/knowledge-bases/{id}/documents`, `POST /v1/knowledge-bases/{id}/documents/upload` (multipart), `POST /v1/knowledge-bases/{id}/search`, `GET/DELETE /v1/documents/{id}`, `POST /v1/documents/{id}/index` |
| Inbox | `GET /v1/conversations`, `GET /v1/conversations/{id}`, `POST /v1/conversations/{id}/{takeover,reply,resolve}`, `GET /v1/handoffs`, `GET/POST /v1/tickets`, `GET/PATCH /v1/tickets/{id}` |
| Widget (public) | `GET /widget.js`, `GET /v1/public/widget/config?key=`, `POST /v1/public/widget/session`, `GET/POST /v1/public/chat/messages`, `GET /v1/public/chat/stream?token=` (SSE) |
| Voice | see above |
| Analytics | `GET /v1/usage?days=`, `GET /v1/analytics/daily?metric=&days=` |

Errors always look like `{"error": {"code", "message", "field_errors": [{field, message}], "request_id"}}`.

Embed the widget: `<script src="https://<api-host>/widget.js" data-key="pk_live_..." async></script>`.

## Events (Kafka)

| Topic | Events |
|---|---|
| `resolvex.organizations` | `organization.created/updated`, `member.joined/removed` |
| `resolvex.audit` | `audit.recorded` (all services → accounts-service) |
| `resolvex.agents` | `agent.created/published/status_changed`, `widget.changed` (invalidates runtime caches) |
| `resolvex.kb.ingestion` | `kb.document.ingest_requested` (work queue) |
| `resolvex.knowledge` | `kb.document.indexed/failed` |
| `resolvex.conversations` | `conversation.started/updated/message_created/handoff_created`, `ticket.created` (drives SSE) |
| `resolvex.calls` | `call.started/ended` |
| `resolvex.usage` | `usage.recorded` (`chat_messages`, `kb_queries`, `embedding_tokens`, `llm_*_tokens`, `voice_minutes`) |

## Not done yet

- **Frontend pages still on static data**: Tickets (the `/v1/tickets` API exists), Integrations, parts of Settings, Topbar notifications. Auth, team, agents, widgets, knowledge, inbox, calls and usage are wired.
- **Draft preview**: the agent builder's test chat runs on the *published* version (widget sessions require a published, online agent).
- **Voice media worker** (Python/Node LiveKit agent) – see contract above.
- **Email delivery** for invitations (the invite URL is returned by the API) and email verification.
- **Quota enforcement / billing**, outbound webhooks, configurable HTTP tools (`order_lookup` etc. are accepted in config but not executable).
- **Distributed rate limiting** (per-instance today) and gateway-level login throttling.
- **Postgres row-level security** as a second tenant-isolation layer (isolation is enforced in every query today).
- **Integration tests** with Testcontainers (end-to-end flows were verified manually against Postgres + Kafka).

-- API keys: server-side credentials exchanged for short-lived access tokens (POST /v1/auth/api-token).
-- Only a SHA-256 hash is stored; the full key is shown once, when it is created or rotated.
create table api_keys (
    id           uuid primary key,
    org_id       uuid        not null references organizations (id) on delete cascade,
    name         text        not null,
    prefix       text        not null,
    last_four    text        not null,
    key_hash     text        not null unique,
    created_by   uuid        references users (id) on delete set null,
    created_at   timestamptz not null default now(),
    rotated_at   timestamptz,
    last_used_at timestamptz,
    revoked_at   timestamptz
);
create index api_keys_org_idx on api_keys (org_id, created_at desc);

-- Outbound webhooks. The signing secret must be readable to compute HMAC signatures, like any webhook provider.
create table webhook_endpoints (
    id               uuid primary key,
    org_id           uuid        not null references organizations (id) on delete cascade,
    url              text        not null,
    description      text        not null default '',
    events           jsonb       not null default '[]',
    secret           text        not null,
    status           text        not null default 'active' check (status in ('active', 'disabled')),
    created_by       uuid        references users (id) on delete set null,
    created_at       timestamptz not null default now(),
    last_delivery_at timestamptz,
    last_status_code int,
    last_error       text,
    failure_streak   int         not null default 0
);
create index webhook_endpoints_org_idx on webhook_endpoints (org_id, created_at);

-- One row per (endpoint, event): the unique key makes Kafka redelivery harmless.
create table webhook_deliveries (
    id              uuid primary key,
    org_id          uuid        not null,
    endpoint_id     uuid        not null references webhook_endpoints (id) on delete cascade,
    event_id        uuid        not null,
    event_type      text        not null,
    body            text        not null,
    status          text        not null default 'pending' check (status in ('pending', 'succeeded', 'failed')),
    attempts        int         not null default 0,
    next_attempt_at timestamptz not null default now(),
    last_status_code int,
    last_error      text,
    created_at      timestamptz not null default now(),
    delivered_at    timestamptz,
    unique (endpoint_id, event_id)
);
create index webhook_deliveries_due_idx on webhook_deliveries (next_attempt_at) where status = 'pending';

-- Workspace notification feed, built from domain events. Read state is a per-user high-water mark.
create table notifications (
    id          uuid primary key,
    org_id      uuid        not null references organizations (id) on delete cascade,
    type        text        not null,
    category    text        not null,
    title       text        not null,
    detail      text        not null default '',
    link        text,
    created_at  timestamptz not null default now()
);
create index notifications_org_idx on notifications (org_id, created_at desc);

create table notification_reads (
    org_id       uuid        not null references organizations (id) on delete cascade,
    user_id      uuid        not null references users (id) on delete cascade,
    last_read_at timestamptz not null,
    primary key (org_id, user_id)
);

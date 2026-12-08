-- Shared by every service database: transactional outbox + consumer idempotency markers.

create table if not exists outbox_events (
    id           bigserial primary key,
    event_id     uuid        not null unique,
    topic        text        not null,
    event_key    text,
    payload      text        not null,
    created_at   timestamptz not null default now(),
    published_at timestamptz,
    attempts     int         not null default 0,
    last_error   text
);

create index if not exists outbox_events_pending_idx on outbox_events (id) where published_at is null;

create table if not exists processed_events (
    event_id     uuid        not null,
    consumer     text        not null,
    processed_at timestamptz not null default now(),
    primary key (event_id, consumer)
);

create table contacts (
    id           uuid primary key,
    org_id       uuid        not null,
    visitor_id   text        not null,
    name         text,
    email        text,
    phone        text,
    attributes   jsonb       not null default '{}',
    created_at   timestamptz not null default now(),
    last_seen_at timestamptz not null default now(),
    unique (org_id, visitor_id)
);

create table conversations (
    id               uuid primary key,
    org_id           uuid        not null,
    agent_id         uuid        not null,
    widget_id        uuid,
    contact_id       uuid references contacts (id) on delete set null,
    channel          text        not null default 'web',
    status           text        not null default 'open'
        check (status in ('open', 'handed_off', 'in_progress', 'resolved', 'closed')),
    resolution       text,
    assigned_user_id uuid,
    subject          text,
    sentiment        text,
    intent           text,
    handoff_count    int         not null default 0,
    message_count    int         not null default 0,
    started_at       timestamptz not null default now(),
    last_message_at  timestamptz not null default now(),
    ended_at         timestamptz
);
create index conversations_org_recent_idx on conversations (org_id, last_message_at desc);
create index conversations_org_status_idx on conversations (org_id, status);
create index conversations_contact_idx on conversations (contact_id, last_message_at desc);

create table messages (
    id                uuid primary key,
    org_id            uuid        not null,
    conversation_id   uuid        not null references conversations (id) on delete cascade,
    role              text        not null check (role in ('user', 'assistant', 'human', 'system')),
    content           text        not null,
    citations         jsonb       not null default '[]',
    tool_calls        jsonb       not null default '[]',
    model             text,
    input_tokens      int,
    output_tokens     int,
    latency_ms        int,
    client_message_id text,
    author_user_id    uuid,
    created_at        timestamptz not null default now()
);
create index messages_conversation_idx on messages (conversation_id, created_at);
create unique index messages_client_id_uq on messages (conversation_id, client_message_id)
    where client_message_id is not null;

create table handoffs (
    id               uuid primary key,
    org_id           uuid        not null,
    conversation_id  uuid        not null references conversations (id) on delete cascade,
    reason           text        not null,
    status           text        not null default 'pending' check (status in ('pending', 'accepted', 'resolved')),
    assigned_user_id uuid,
    summary          text,
    created_at       timestamptz not null default now(),
    accepted_at      timestamptz,
    resolved_at      timestamptz
);
create index handoffs_org_status_idx on handoffs (org_id, status, created_at desc);

create table tickets (
    id               uuid primary key,
    org_id           uuid        not null,
    number           bigserial   not null,
    conversation_id  uuid references conversations (id) on delete set null,
    contact_id       uuid references contacts (id) on delete set null,
    subject          text        not null,
    description      text        not null default '',
    priority         text        not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
    status           text        not null default 'open' check (status in ('open', 'pending', 'resolved', 'closed')),
    assignee_user_id uuid,
    created_by       text        not null,
    tags             jsonb       not null default '[]',
    created_at       timestamptz not null default now(),
    updated_at       timestamptz not null default now()
);
create index tickets_org_idx on tickets (org_id, created_at desc);

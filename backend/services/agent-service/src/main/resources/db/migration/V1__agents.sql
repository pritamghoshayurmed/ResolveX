create table agents (
    id                   uuid primary key,
    org_id               uuid        not null,
    type                 text        not null check (type in ('chat', 'voice')),
    name                 text        not null,
    status               text        not null default 'draft' check (status in ('draft', 'active', 'paused', 'archived')),
    draft_config         jsonb       not null,
    published_version_id uuid,
    published_version    int,
    created_at           timestamptz not null default now(),
    updated_at           timestamptz not null default now(),
    -- Exactly one chat agent and one voice agent per organization.
    unique (org_id, type)
);

create table agent_versions (
    id           uuid primary key,
    agent_id     uuid        not null references agents (id) on delete cascade,
    org_id       uuid        not null,
    version      int         not null,
    config       jsonb       not null,
    changelog    text,
    created_by   uuid,
    created_at   timestamptz not null default now(),
    published_at timestamptz,
    unique (agent_id, version)
);

alter table agents
    add constraint agents_published_version_fk foreign key (published_version_id) references agent_versions (id);

create table widgets (
    id              uuid primary key,
    org_id          uuid        not null,
    agent_id        uuid        not null references agents (id) on delete cascade,
    name            text        not null,
    public_key      text        not null unique,
    status          text        not null default 'active' check (status in ('active', 'disabled')),
    allowed_origins jsonb       not null default '[]',
    appearance      jsonb       not null default '{}',
    greeting        text,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);
create index widgets_org_idx on widgets (org_id);

create table organizations (
    id            uuid primary key,
    name          text        not null,
    slug          text        not null unique,
    industry      text,
    plan          text        not null default 'trial',
    plan_status   text        not null default 'trialing',
    trial_ends_at timestamptz,
    created_at    timestamptz not null default now(),
    updated_at    timestamptz not null default now()
);

create table users (
    id             uuid primary key,
    full_name      text        not null,
    email          text        not null,
    password_hash  text        not null,
    avatar_url     text,
    email_verified boolean     not null default false,
    status         text        not null default 'active',
    last_login_at  timestamptz,
    created_at     timestamptz not null default now(),
    updated_at     timestamptz not null default now()
);
create unique index users_email_uq on users (lower(email));

create table roles (
    id          uuid primary key,
    org_id      uuid        not null references organizations (id) on delete cascade,
    key         text        not null,
    name        text        not null,
    description text        not null default '',
    rank        int         not null,
    is_system   boolean     not null default false,
    is_owner    boolean     not null default false,
    permissions jsonb       not null default '[]',
    created_at  timestamptz not null default now(),
    unique (org_id, key)
);

create table departments (
    id          uuid primary key,
    org_id      uuid        not null references organizations (id) on delete cascade,
    name        text        not null,
    description text        not null default '',
    created_at  timestamptz not null default now()
);
create unique index departments_name_uq on departments (org_id, lower(name));

create table memberships (
    id             uuid primary key,
    org_id         uuid        not null references organizations (id) on delete cascade,
    user_id        uuid        not null references users (id) on delete cascade,
    role_id        uuid        not null references roles (id),
    department_id  uuid references departments (id) on delete set null,
    status         text        not null default 'active',
    presence       text        not null default 'offline',
    last_active_at timestamptz,
    joined_at      timestamptz not null default now(),
    unique (org_id, user_id)
);
create index memberships_user_idx on memberships (user_id);

create table invitations (
    id                 uuid primary key,
    org_id             uuid        not null references organizations (id) on delete cascade,
    email              text        not null,
    role_id            uuid        not null references roles (id),
    department_id      uuid references departments (id) on delete set null,
    token_hash         text        not null unique,
    status             text        not null,
    invited_by_user_id uuid references users (id) on delete set null,
    invited_by_name    text,
    expires_at         timestamptz not null,
    accepted_at        timestamptz,
    created_at         timestamptz not null default now()
);
create index invitations_org_idx on invitations (org_id, created_at desc);

create table refresh_tokens (
    id          uuid primary key,
    user_id     uuid        not null references users (id) on delete cascade,
    org_id      uuid        not null references organizations (id) on delete cascade,
    token_hash  text        not null unique,
    family_id   uuid        not null,
    expires_at  timestamptz not null,
    revoked_at  timestamptz,
    created_at  timestamptz not null default now()
);
create index refresh_tokens_family_idx on refresh_tokens (family_id);

create table org_settings (
    org_id     uuid        not null references organizations (id) on delete cascade,
    section    text        not null,
    data       jsonb       not null default '{}',
    updated_at timestamptz not null default now(),
    primary key (org_id, section)
);

create table audit_logs (
    id            uuid primary key,
    org_id        uuid        not null,
    actor_user_id uuid,
    actor_name    text,
    actor_email   text,
    action        text        not null,
    target_type   text,
    target_id     text,
    details       jsonb,
    source        text,
    created_at    timestamptz not null
);
create index audit_logs_org_idx on audit_logs (org_id, created_at desc);

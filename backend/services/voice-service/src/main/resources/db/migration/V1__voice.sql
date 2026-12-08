create table phone_numbers (
    id         uuid primary key,
    org_id     uuid        not null,
    e164       text        not null unique,
    agent_id   uuid,
    label      text,
    created_at timestamptz not null default now()
);
create index phone_numbers_org_idx on phone_numbers (org_id);

create table calls (
    id                  uuid primary key,
    org_id              uuid        not null,
    agent_id            uuid,
    agent_version_id    uuid,
    conversation_id     uuid,
    direction           text        not null check (direction in ('inbound', 'outbound', 'test')),
    status              text        not null default 'queued'
        check (status in ('queued', 'ringing', 'in_progress', 'completed', 'failed', 'transferred', 'no_answer')),
    from_number         text,
    to_number           text,
    livekit_room        text        not null unique,
    sip_participant_id  text,
    started_at          timestamptz not null default now(),
    answered_at         timestamptz,
    ended_at            timestamptz,
    duration_sec        int         not null default 0,
    disposition         text,
    summary             text,
    transcript          jsonb       not null default '[]',
    recording_url       text,
    created_by          uuid
);
create index calls_org_recent_idx on calls (org_id, started_at desc);

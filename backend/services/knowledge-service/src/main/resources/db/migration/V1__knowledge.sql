create table knowledge_bases (
    id                   uuid primary key,
    org_id               uuid        not null,
    name                 text        not null,
    description          text        not null default '',
    status               text        not null default 'active',
    embedding_model      text        not null,
    embedding_dimensions int         not null,
    created_at           timestamptz not null default now(),
    updated_at           timestamptz not null default now()
);
create index knowledge_bases_org_idx on knowledge_bases (org_id);

create table kb_documents (
    id          uuid primary key,
    org_id      uuid        not null,
    kb_id       uuid        not null references knowledge_bases (id) on delete cascade,
    title       text        not null,
    source_type text        not null check (source_type in ('text', 'faq', 'url', 'file')),
    source_uri  text,
    mime_type   text,
    size_bytes  bigint      not null default 0,
    content     text,
    status      text        not null default 'pending' check (status in ('pending', 'processing', 'indexed', 'failed')),
    error       text,
    chunk_count int         not null default 0,
    metadata    jsonb       not null default '{}',
    indexed_at  timestamptz,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);
create index kb_documents_kb_idx on kb_documents (kb_id, created_at desc);

-- Portable vector store for PostgreSQL without pgvector (local development, small knowledge bases).
-- Embeddings are L2-normalised, so cosine similarity is the dot product; search is an exact scan
-- scoped by organization and knowledge base.
create table kb_chunks (
    id          uuid primary key,
    org_id      uuid        not null,
    kb_id       uuid        not null references knowledge_bases (id) on delete cascade,
    document_id uuid        not null references kb_documents (id) on delete cascade,
    chunk_index int         not null,
    content     text        not null,
    token_count int         not null default 0,
    embedding   real[]      not null,
    created_at  timestamptz not null default now()
);
create index kb_chunks_scope_idx on kb_chunks (org_id, kb_id);
create index kb_chunks_document_idx on kb_chunks (document_id);

create or replace function rx_dot(a real[], b real[]) returns double precision
    language sql immutable strict parallel safe as
$$ select sum(x * y) from unnest(a, b) as t(x, y) $$;

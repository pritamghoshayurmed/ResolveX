-- Production vector store: pgvector with an HNSW index (cosine distance).
create extension if not exists vector;

create table kb_chunks (
    id          uuid primary key,
    org_id      uuid        not null,
    kb_id       uuid        not null references knowledge_bases (id) on delete cascade,
    document_id uuid        not null references kb_documents (id) on delete cascade,
    chunk_index int         not null,
    content     text        not null,
    token_count int         not null default 0,
    embedding   vector(1024) not null,
    created_at  timestamptz not null default now()
);
create index kb_chunks_scope_idx on kb_chunks (org_id, kb_id);
create index kb_chunks_document_idx on kb_chunks (document_id);
create index kb_chunks_embedding_idx on kb_chunks using hnsw (embedding vector_cosine_ops);

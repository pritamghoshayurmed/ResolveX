package com.resolvex.knowledge.store;

import com.resolvex.common.json.Db;
import com.resolvex.knowledge.api.Dtos.DocumentDto;
import com.resolvex.knowledge.api.Dtos.KnowledgeBaseDto;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class KnowledgeStore {

    /** Document fields needed by the ingestion worker (includes the raw content, never returned by the API). */
    public record DocumentSource(UUID id, UUID orgId, UUID kbId, String title, String sourceType, String sourceUri,
                                 String mimeType, String content, String status) {
    }

    private static final String DOC_COLUMNS = """
            id, kb_id, title, source_type, source_uri, mime_type, size_bytes, status, error, chunk_count,
            indexed_at, created_at""";

    private final JdbcClient jdbc;

    public KnowledgeStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // ---- knowledge bases

    public void insertKb(UUID id, UUID orgId, String name, String description, String model, int dimensions) {
        jdbc.sql("""
                        insert into knowledge_bases (id, org_id, name, description, embedding_model, embedding_dimensions)
                        values (?, ?, ?, ?, ?, ?)""")
                .params(id, orgId, name, description == null ? "" : description, model, dimensions).update();
    }

    public List<KnowledgeBaseDto> listKbs(UUID orgId) {
        return jdbc.sql("""
                        select kb.*, (select count(*) from kb_documents d where d.kb_id = kb.id) as document_count
                        from knowledge_bases kb where kb.org_id = ? order by kb.created_at""")
                .param(orgId).query(KnowledgeStore::mapKb).list();
    }

    public Optional<KnowledgeBaseDto> findKb(UUID orgId, UUID id) {
        return jdbc.sql("""
                        select kb.*, (select count(*) from kb_documents d where d.kb_id = kb.id) as document_count
                        from knowledge_bases kb where kb.org_id = ? and kb.id = ?""")
                .params(orgId, id).query(KnowledgeStore::mapKb).optional();
    }

    public long countKbs(UUID orgId) {
        return jdbc.sql("select count(*) from knowledge_bases where org_id = ?").param(orgId).query(Long.class).single();
    }

    /** Keeps only ids that belong to the organization - callers may pass stale or foreign ids. */
    public List<UUID> ownedKbIds(UUID orgId, List<UUID> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        return jdbc.sql("select id from knowledge_bases where org_id = ? and id = any(?::uuid[])")
                .params(orgId, VectorIndex.uuidArray(ids)).query(UUID.class).list();
    }

    public List<UUID> allKbIds(UUID orgId) {
        return jdbc.sql("select id from knowledge_bases where org_id = ?").param(orgId).query(UUID.class).list();
    }

    public void updateKb(UUID orgId, UUID id, String name, String description) {
        jdbc.sql("""
                        update knowledge_bases set name = coalesce(?, name), description = coalesce(?, description),
                        updated_at = now() where org_id = ? and id = ?""")
                .params(name, description, orgId, id).update();
    }

    public int deleteKb(UUID orgId, UUID id) {
        return jdbc.sql("delete from knowledge_bases where org_id = ? and id = ?").params(orgId, id).update();
    }

    // ---- documents

    public void insertDocument(UUID id, UUID orgId, UUID kbId, String title, String sourceType, String sourceUri,
                               String mimeType, long sizeBytes, String content, Map<String, Object> metadata) {
        jdbc.sql("""
                        insert into kb_documents (id, org_id, kb_id, title, source_type, source_uri, mime_type,
                                                  size_bytes, content, status, metadata)
                        values (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?::jsonb)""")
                .params(id, orgId, kbId, title, sourceType, sourceUri, mimeType, sizeBytes, content,
                        Db.json(metadata == null ? Map.of() : metadata))
                .update();
        touchKb(kbId);
    }

    public List<DocumentDto> listDocuments(UUID orgId, UUID kbId) {
        return jdbc.sql("select " + DOC_COLUMNS + " from kb_documents where org_id = ? and kb_id = ? order by created_at desc")
                .params(orgId, kbId).query(KnowledgeStore::mapDocument).list();
    }

    public Optional<DocumentDto> findDocument(UUID orgId, UUID id) {
        return jdbc.sql("select " + DOC_COLUMNS + " from kb_documents where org_id = ? and id = ?")
                .params(orgId, id).query(KnowledgeStore::mapDocument).optional();
    }

    public Optional<DocumentSource> lockSource(UUID id) {
        return jdbc.sql("""
                        select id, org_id, kb_id, title, source_type, source_uri, mime_type, content, status
                        from kb_documents where id = ? for update""")
                .param(id)
                .query((rs, i) -> new DocumentSource(Db.uuid(rs, "id"), Db.uuid(rs, "org_id"), Db.uuid(rs, "kb_id"),
                        rs.getString("title"), rs.getString("source_type"), rs.getString("source_uri"),
                        rs.getString("mime_type"), rs.getString("content"), rs.getString("status")))
                .optional();
    }

    public void markStatus(UUID id, String status, String error) {
        jdbc.sql("update kb_documents set status = ?, error = ?, updated_at = now() where id = ?")
                .params(status, error, id).update();
    }

    public void markIndexed(UUID id, String content, long sizeBytes, String mimeType, int chunkCount) {
        jdbc.sql("""
                        update kb_documents set status = 'indexed', error = null, content = ?, size_bytes = ?,
                          mime_type = coalesce(?, mime_type), chunk_count = ?, indexed_at = now(), updated_at = now()
                        where id = ?""")
                .params(content, sizeBytes, mimeType, chunkCount, id).update();
    }

    public int deleteDocument(UUID orgId, UUID id) {
        return jdbc.sql("delete from kb_documents where org_id = ? and id = ?").params(orgId, id).update();
    }

    private void touchKb(UUID kbId) {
        jdbc.sql("update knowledge_bases set updated_at = now() where id = ?").param(kbId).update();
    }

    static KnowledgeBaseDto mapKb(ResultSet rs, int row) throws SQLException {
        return new KnowledgeBaseDto(Db.uuid(rs, "id"), Db.uuid(rs, "org_id"), rs.getString("name"),
                rs.getString("description"), rs.getString("status"), rs.getString("embedding_model"),
                rs.getInt("embedding_dimensions"), rs.getLong("document_count"), Db.instant(rs, "created_at"),
                Db.instant(rs, "updated_at"));
    }

    static DocumentDto mapDocument(ResultSet rs, int row) throws SQLException {
        return new DocumentDto(Db.uuid(rs, "id"), Db.uuid(rs, "kb_id"), rs.getString("title"),
                rs.getString("source_type"), rs.getString("source_uri"), rs.getString("mime_type"),
                rs.getLong("size_bytes"), rs.getString("status"), rs.getString("error"), rs.getInt("chunk_count"),
                Db.instant(rs, "indexed_at"), Db.instant(rs, "created_at"));
    }
}

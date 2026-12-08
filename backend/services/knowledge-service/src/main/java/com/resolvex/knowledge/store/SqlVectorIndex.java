package com.resolvex.knowledge.store;

import com.resolvex.common.json.Db;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * One SQL implementation, two dialects:
 * <ul>
 *   <li>{@code pgvector}: {@code vector(1024)} column, cosine distance operator, HNSW with iterative scans so
 *       tenant filters still return enough rows;</li>
 *   <li>{@code array}: {@code real[]} column and an exact dot-product scan (vectors are normalised).</li>
 * </ul>
 */
public class SqlVectorIndex implements VectorIndex {

    private final JdbcClient jdbc;
    private final boolean pgvector;

    public SqlVectorIndex(JdbcClient jdbc, boolean pgvector) {
        this.jdbc = jdbc;
        this.pgvector = pgvector;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void replaceChunks(UUID orgId, UUID kbId, UUID documentId, List<ChunkRow> chunks) {
        jdbc.sql("delete from kb_chunks where document_id = ?").param(documentId).update();
        String cast = pgvector ? "?::vector" : "?::real[]";
        for (ChunkRow chunk : chunks) {
            jdbc.sql("insert into kb_chunks (id, org_id, kb_id, document_id, chunk_index, content, token_count, embedding) "
                            + "values (?, ?, ?, ?, ?, ?, ?, " + cast + ")")
                    .params(chunk.id(), orgId, kbId, documentId, chunk.chunkIndex(), chunk.content(), chunk.tokenCount(),
                            vectorParam(chunk.embedding()))
                    .update();
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<Hit> search(UUID orgId, List<UUID> kbIds, float[] query, int topK, double minScore) {
        if (kbIds.isEmpty()) {
            return List.of();
        }
        String sql;
        if (pgvector) {
            jdbc.sql("set local hnsw.ef_search = 100").update();
            jdbc.sql("set local hnsw.iterative_scan = relaxed_order").update();
            sql = """
                    select c.id, c.document_id, c.kb_id, d.title, d.source_uri, c.content,
                           1 - (c.embedding <=> ?::vector) as score
                    from kb_chunks c join kb_documents d on d.id = c.document_id
                    where c.org_id = ? and c.kb_id = any(?::uuid[])
                    order by c.embedding <=> ?::vector
                    limit ?""";
            String vector = vectorParam(query);
            return filter(jdbc.sql(sql).params(vector, orgId, VectorIndex.uuidArray(kbIds), vector, topK), minScore);
        }
        sql = """
                select c.id, c.document_id, c.kb_id, d.title, d.source_uri, c.content,
                       rx_dot(c.embedding, ?::real[]) as score
                from kb_chunks c join kb_documents d on d.id = c.document_id
                where c.org_id = ? and c.kb_id = any(?::uuid[])
                order by score desc
                limit ?""";
        return filter(jdbc.sql(sql).params(vectorParam(query), orgId, VectorIndex.uuidArray(kbIds), topK), minScore);
    }

    private List<Hit> filter(JdbcClient.StatementSpec spec, double minScore) {
        return spec.query((rs, i) -> new Hit(Db.uuid(rs, "id"), Db.uuid(rs, "document_id"), Db.uuid(rs, "kb_id"),
                        rs.getString("title"), rs.getString("source_uri"), rs.getString("content"), rs.getDouble("score")))
                .list().stream()
                .filter(h -> h.score() >= minScore)
                .toList();
    }

    private String vectorParam(float[] vector) {
        String body = VectorIndex.literal(vector);
        return pgvector ? "[" + body + "]" : "{" + body + "}";
    }
}

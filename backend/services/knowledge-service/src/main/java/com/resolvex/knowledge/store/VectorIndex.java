package com.resolvex.knowledge.store;

import java.util.List;
import java.util.UUID;

/** Chunk storage + similarity search. Implementations differ only in how the embedding column is typed. */
public interface VectorIndex {

    record ChunkRow(UUID id, int chunkIndex, String content, int tokenCount, float[] embedding) {
    }

    record Hit(UUID chunkId, UUID documentId, UUID kbId, String title, String sourceUri, String content, double score) {
    }

    /** Replaces all chunks of a document. */
    void replaceChunks(UUID orgId, UUID kbId, UUID documentId, List<ChunkRow> chunks);

    List<Hit> search(UUID orgId, List<UUID> kbIds, float[] query, int topK, double minScore);

    /** Comma-separated components, wrapped by callers as [..] (pgvector) or {..} (real[]). */
    static String literal(float[] vector) {
        StringBuilder sb = new StringBuilder(vector.length * 10);
        for (int i = 0; i < vector.length; i++) {
            sb.append(i == 0 ? "" : ",").append(vector[i]);
        }
        return sb.toString();
    }

    static String uuidArray(List<UUID> ids) {
        return "{" + String.join(",", ids.stream().map(UUID::toString).toList()) + "}";
    }
}

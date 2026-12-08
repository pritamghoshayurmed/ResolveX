package com.resolvex.knowledge.api;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Shapes from frontend/src/lib/support-types.ts (KnowledgeBase, KnowledgeDocument, KnowledgeSearchHit). */
public final class Dtos {

    private Dtos() {
    }

    public record KnowledgeBaseDto(UUID id, UUID orgId, String name, String description, String status,
                                   String embeddingModel, int embeddingDimensions, long documentCount,
                                   Instant createdAt, Instant updatedAt) {
    }

    public record CreateKnowledgeBaseRequest(@NotBlank @Size(max = 120) String name,
                                             @Size(max = 1000) String description) {
    }

    public record UpdateKnowledgeBaseRequest(@Size(min = 1, max = 120) String name,
                                             @Size(max = 1000) String description) {
    }

    public record DocumentDto(UUID id, UUID kbId, String title, String sourceType, String sourceUri, String mimeType,
                              long sizeBytes, String status, String error, int chunkCount, Instant indexedAt,
                              Instant createdAt) {
    }

    /** {@code content} is required except for {@code url} documents, which are fetched by the ingestion worker. */
    public record CreateDocumentRequest(@NotBlank @Size(max = 300) String title,
                                        @Size(max = 2_000_000) String content,
                                        @Pattern(regexp = "text|faq|url|file") String sourceType,
                                        @Size(max = 2000) String sourceUri,
                                        Map<String, Object> metadata) {
    }

    public record IndexResult(UUID documentId, String status, int chunkCount) {
    }

    public record SearchRequest(@NotBlank @Size(max = 2000) String query, List<UUID> kbIds,
                                @Min(1) @Max(20) Integer topK, Double minScore) {
    }

    public record SearchHit(String text, Double score, UUID documentId, UUID kbId, String title, String sourceUri) {
    }

    /** Internal search used by the chat and voice runtimes. */
    public record InternalSearchRequest(@NotNull UUID orgId, List<UUID> kbIds, @NotBlank @Size(max = 4000) String query,
                                        @Min(1) @Max(20) Integer topK, Double minScore, String source) {
    }
}

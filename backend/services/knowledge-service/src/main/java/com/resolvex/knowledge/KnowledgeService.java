package com.resolvex.knowledge;

import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.events.EventPublisher;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import com.resolvex.common.security.CurrentUser;
import com.resolvex.common.web.ApiException;
import com.resolvex.knowledge.api.Dtos.CreateDocumentRequest;
import com.resolvex.knowledge.api.Dtos.DocumentDto;
import com.resolvex.knowledge.api.Dtos.IndexResult;
import com.resolvex.knowledge.api.Dtos.KnowledgeBaseDto;
import com.resolvex.knowledge.api.Dtos.SearchHit;
import com.resolvex.knowledge.embed.EmbeddingClient;
import com.resolvex.knowledge.ingest.TextExtractor;
import com.resolvex.knowledge.store.KnowledgeStore;
import com.resolvex.knowledge.store.VectorIndex;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class KnowledgeService {

    private static final int MAX_KBS_PER_ORG = 50;

    private final KnowledgeStore store;
    private final VectorIndex index;
    private final EmbeddingClient embeddings;
    private final EventPublisher events;
    private final KnowledgeProperties props;

    public KnowledgeService(KnowledgeStore store, VectorIndex index, EmbeddingClient embeddings, EventPublisher events,
                            KnowledgeProperties props) {
        this.store = store;
        this.index = index;
        this.embeddings = embeddings;
        this.events = events;
        this.props = props;
    }

    // ------------------------------------------------------------------ knowledge bases

    @Transactional(readOnly = true)
    public List<KnowledgeBaseDto> list(UUID orgId) {
        return store.listKbs(orgId);
    }

    @Transactional(readOnly = true)
    public KnowledgeBaseDto get(UUID orgId, UUID kbId) {
        return store.findKb(orgId, kbId).orElseThrow(() -> ApiException.notFound("Knowledge base"));
    }

    @Transactional
    public KnowledgeBaseDto create(CurrentUser user, String name, String description) {
        if (store.countKbs(user.orgId()) >= MAX_KBS_PER_ORG) {
            throw ApiException.conflict("limit_reached", "Knowledge base limit reached.");
        }
        UUID id = createInternal(user.orgId(), name.trim(), description);
        events.audit(AuditEvent.by(user, "kb.created", "knowledge_base", id, Map.of("name", name)));
        return get(user.orgId(), id);
    }

    @Transactional
    public UUID createInternal(UUID orgId, String name, String description) {
        UUID id = UUID.randomUUID();
        store.insertKb(id, orgId, name, description, embeddings.model(), EmbeddingClient.DIMENSIONS);
        return id;
    }

    @Transactional
    public KnowledgeBaseDto update(CurrentUser user, UUID kbId, String name, String description) {
        get(user.orgId(), kbId);
        store.updateKb(user.orgId(), kbId, name == null ? null : name.trim(), description);
        return get(user.orgId(), kbId);
    }

    @Transactional
    public void delete(CurrentUser user, UUID kbId) {
        if (store.deleteKb(user.orgId(), kbId) == 0) {
            throw ApiException.notFound("Knowledge base");
        }
        events.audit(AuditEvent.by(user, "kb.deleted", "knowledge_base", kbId, Map.of()));
    }

    // ------------------------------------------------------------------ documents

    @Transactional(readOnly = true)
    public List<DocumentDto> documents(UUID orgId, UUID kbId) {
        get(orgId, kbId);
        return store.listDocuments(orgId, kbId);
    }

    @Transactional(readOnly = true)
    public DocumentDto document(UUID orgId, UUID documentId) {
        return store.findDocument(orgId, documentId).orElseThrow(() -> ApiException.notFound("Document"));
    }

    @Transactional
    public DocumentDto addDocument(CurrentUser user, UUID kbId, CreateDocumentRequest request) {
        get(user.orgId(), kbId);
        String sourceType = request.sourceType() == null ? "text" : request.sourceType();
        String content = request.content();
        if ("url".equals(sourceType)) {
            if (request.sourceUri() == null || request.sourceUri().isBlank()) {
                throw ApiException.validation("source_uri", "A URL is required for url documents.");
            }
        } else if (content == null || content.isBlank()) {
            throw ApiException.validation("content", "Content is required.");
        }
        if (content != null && content.length() > props.maxDocumentChars()) {
            throw ApiException.validation("content", "Document is too long.");
        }
        long size = content == null ? 0 : content.getBytes(StandardCharsets.UTF_8).length;
        return insertAndQueue(user, kbId, request.title().trim(), sourceType, request.sourceUri(), "text/plain", size,
                content, request.metadata());
    }

    @Transactional
    public DocumentDto upload(CurrentUser user, UUID kbId, MultipartFile file, String title) {
        get(user.orgId(), kbId);
        if (file.isEmpty()) {
            throw ApiException.validation("file", "The file is empty.");
        }
        TextExtractor.Extracted extracted;
        try {
            extracted = TextExtractor.extract(file.getBytes(), file.getContentType(), file.getOriginalFilename());
        } catch (IllegalArgumentException e) {
            throw ApiException.validation("file", e.getMessage());
        } catch (java.io.IOException e) {
            throw ApiException.badRequest("upload_failed", "Could not read the uploaded file.");
        }
        if (extracted.text().isBlank()) {
            throw ApiException.validation("file", "No text could be extracted from this file.");
        }
        String name = title != null && !title.isBlank() ? title.trim()
                : file.getOriginalFilename() == null ? "Uploaded file" : file.getOriginalFilename();
        String text = extracted.text().length() > props.maxDocumentChars()
                ? extracted.text().substring(0, props.maxDocumentChars()) : extracted.text();
        return insertAndQueue(user, kbId, name, "file", file.getOriginalFilename(), extracted.mimeType(),
                file.getSize(), text, Map.of());
    }

    @Transactional
    public IndexResult reindex(CurrentUser user, UUID documentId) {
        DocumentDto doc = document(user.orgId(), documentId);
        store.markStatus(documentId, "pending", null);
        queue(user.orgId(), documentId, doc.kbId());
        return new IndexResult(documentId, "pending", doc.chunkCount());
    }

    @Transactional
    public void deleteDocument(CurrentUser user, UUID documentId) {
        if (store.deleteDocument(user.orgId(), documentId) == 0) {
            throw ApiException.notFound("Document");
        }
        events.audit(AuditEvent.by(user, "kb.document_deleted", "document", documentId, Map.of()));
    }

    private DocumentDto insertAndQueue(CurrentUser user, UUID kbId, String title, String sourceType, String sourceUri,
                                       String mimeType, long size, String content, Map<String, Object> metadata) {
        UUID id = UUID.randomUUID();
        store.insertDocument(id, user.orgId(), kbId, title, sourceType, sourceUri, mimeType, size, content, metadata);
        queue(user.orgId(), id, kbId);
        events.audit(AuditEvent.by(user, "kb.document_added", "document", id,
                Map.of("title", title, "source_type", sourceType)));
        return document(user.orgId(), id);
    }

    private void queue(UUID orgId, UUID documentId, UUID kbId) {
        events.publish(Topics.KB_INGESTION, EventTypes.DOCUMENT_INGEST_REQUESTED, orgId, documentId,
                Map.of("document_id", documentId, "kb_id", kbId));
    }

    // ------------------------------------------------------------------ search

    /**
     * Semantic search across the given knowledge bases (or all of the organization's when none are given).
     * Foreign or stale ids are silently dropped, so a tenant can never read another tenant's chunks.
     */
    @Transactional
    public List<SearchHit> search(UUID orgId, List<UUID> requestedKbIds, String query, Integer topK, Double minScore,
                                  String source) {
        List<UUID> kbIds = requestedKbIds == null || requestedKbIds.isEmpty()
                ? store.allKbIds(orgId)
                : store.ownedKbIds(orgId, requestedKbIds);
        int k = topK == null ? 5 : Math.clamp(topK, 1, 20);
        double threshold = minScore == null ? 0.0 : minScore;
        if (embeddings instanceof com.resolvex.knowledge.embed.HashingEmbeddingClient) {
            // Lexical scores live on a much lower scale than semantic ones; thresholds tuned for
            // Bedrock embeddings would discard every hit, so only drop clearly unrelated chunks.
            threshold = Math.min(threshold, 0.02);
        }
        float[] vector = embeddings.embed(List.of(query)).vectors().getFirst();
        List<SearchHit> hits = index.search(orgId, kbIds, vector, k, threshold).stream()
                .map(h -> new SearchHit(h.content(), round(h.score()), h.documentId(), h.kbId(), h.title(), h.sourceUri()))
                .toList();
        events.usage(orgId, "kb_queries", 1, Map.of("source", source == null ? "dashboard" : source,
                "hits", hits.size()));
        return hits;
    }

    private static double round(double score) {
        return Math.round(score * 1000.0) / 1000.0;
    }

    /** Creates a starter knowledge base for a new organization; idempotent per event. */
    @Transactional
    public void provisionDefault(UUID orgId) {
        if (store.countKbs(orgId) == 0) {
            createInternal(orgId, "General", "Product documentation, FAQs and policies.");
        }
    }
}

package com.resolvex.knowledge.ingest;

import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.events.EventEnvelope;
import com.resolvex.common.events.EventPublisher;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import com.resolvex.knowledge.KnowledgeProperties;
import com.resolvex.knowledge.embed.EmbeddingClient;
import com.resolvex.knowledge.store.KnowledgeStore;
import com.resolvex.knowledge.store.KnowledgeStore.DocumentSource;
import com.resolvex.knowledge.store.VectorIndex;
import com.resolvex.knowledge.store.VectorIndex.ChunkRow;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Consumes ingestion requests: fetch (URL documents) → extract → chunk → embed → replace chunks. Slow
 * network work happens outside database transactions; each state change commits on its own so the UI
 * sees {@code processing} while embedding runs. Failures mark the document {@code failed} with a reason
 * instead of retrying forever; users re-trigger with "reindex".
 */
@Component
public class IngestionWorker {

    private static final Logger log = LoggerFactory.getLogger(IngestionWorker.class);
    private static final int EMBED_BATCH = 64;

    private final KnowledgeStore store;
    private final VectorIndex index;
    private final EmbeddingClient embeddings;
    private final EventPublisher events;
    private final TransactionTemplate tx;
    private final Chunker chunker;
    private final SafeUrlFetcher fetcher;
    private final int maxChars;

    public IngestionWorker(KnowledgeStore store, VectorIndex index, EmbeddingClient embeddings, EventPublisher events,
                           TransactionTemplate tx, KnowledgeProperties props) {
        this.store = store;
        this.index = index;
        this.embeddings = embeddings;
        this.events = events;
        this.tx = tx;
        this.chunker = new Chunker(props.chunkSize(), props.chunkOverlap());
        this.fetcher = new SafeUrlFetcher(props.allowedHosts());
        this.maxChars = props.maxDocumentChars();
    }

    @KafkaListener(topics = Topics.KB_INGESTION, groupId = "knowledge-service.ingestion")
    public void onMessage(String message) {
        EventEnvelope envelope = EventEnvelope.parse(message);
        if (!EventTypes.DOCUMENT_INGEST_REQUESTED.equals(envelope.type())) {
            return;
        }
        UUID documentId = UUID.fromString(String.valueOf(envelope.payload().get("document_id")));
        ingest(documentId);
    }

    public void ingest(UUID documentId) {
        DocumentSource doc = tx.execute(status -> {
            DocumentSource source = store.lockSource(documentId).orElse(null);
            if (source != null) {
                store.markStatus(documentId, "processing", null);
            }
            return source;
        });
        if (doc == null) {
            log.info("Document {} was deleted before ingestion", documentId);
            return;
        }
        try {
            String mimeType = doc.mimeType();
            String text = doc.content();
            if ("url".equals(doc.sourceType()) && (text == null || text.isBlank())) {
                SafeUrlFetcher.Fetched fetched = fetcher.fetch(doc.sourceUri());
                TextExtractor.Extracted extracted = TextExtractor.extract(fetched.body(), fetched.contentType(),
                        fetched.finalUrl());
                text = extracted.text();
                mimeType = extracted.mimeType();
            }
            if (text == null || text.isBlank()) {
                throw new IllegalArgumentException("The document has no text content.");
            }
            if (text.length() > maxChars) {
                text = text.substring(0, maxChars);
            }
            List<String> chunks = chunker.chunk(text);
            if (chunks.isEmpty()) {
                throw new IllegalArgumentException("The document has no text content.");
            }
            List<ChunkRow> rows = new ArrayList<>(chunks.size());
            long tokens = 0;
            for (int start = 0; start < chunks.size(); start += EMBED_BATCH) {
                List<String> batch = chunks.subList(start, Math.min(chunks.size(), start + EMBED_BATCH));
                // Prefix the title so short chunks keep their context in vector space.
                List<String> inputs = batch.stream().map(c -> doc.title() + "\n" + c).toList();
                EmbeddingClient.Result result = embeddings.embed(inputs);
                tokens += result.inputTokens();
                for (int i = 0; i < batch.size(); i++) {
                    rows.add(new ChunkRow(UUID.randomUUID(), start + i, batch.get(i),
                            Chunker.estimateTokens(batch.get(i)), result.vectors().get(i)));
                }
            }
            String finalText = text;
            String finalMime = mimeType;
            long totalTokens = tokens;
            tx.executeWithoutResult(status -> {
                if (store.lockSource(documentId).isEmpty()) {
                    return; // deleted while we were embedding
                }
                index.replaceChunks(doc.orgId(), doc.kbId(), documentId, rows);
                store.markIndexed(documentId, finalText, finalText.getBytes(StandardCharsets.UTF_8).length,
                        finalMime, rows.size());
                events.publish(Topics.KNOWLEDGE, EventTypes.DOCUMENT_INDEXED, doc.orgId(), documentId,
                        Map.of("document_id", documentId, "kb_id", doc.kbId(), "title", doc.title(),
                                "chunk_count", rows.size()));
                events.usage(doc.orgId(), "embedding_tokens", totalTokens,
                        Map.of("model", embeddings.model(), "document_id", documentId));
                events.audit(AuditEvent.system(doc.orgId(), "kb.document_indexed", "document", documentId,
                        Map.of("title", doc.title(), "chunks", rows.size())));
            });
            log.info("Indexed document {} into {} chunks", documentId, rows.size());
        } catch (Exception e) {
            if (e instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            String reason = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
            log.warn("Ingestion of document {} failed: {}", documentId, reason);
            tx.executeWithoutResult(status -> {
                store.markStatus(documentId, "failed", reason.length() > 500 ? reason.substring(0, 500) : reason);
                events.publish(Topics.KNOWLEDGE, EventTypes.DOCUMENT_FAILED, doc.orgId(), documentId,
                        Map.of("document_id", documentId, "kb_id", doc.kbId(), "title", doc.title(),
                                "error", reason));
            });
        }
    }
}

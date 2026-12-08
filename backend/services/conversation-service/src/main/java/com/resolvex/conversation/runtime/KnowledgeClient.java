package com.resolvex.conversation.runtime;

import com.resolvex.common.client.InternalClients;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Retrieval against knowledge-service. Failures degrade to "no context" rather than failing the chat. */
@Component
public class KnowledgeClient {

    private static final Logger log = LoggerFactory.getLogger(KnowledgeClient.class);

    public record Hit(String text, Double score, UUID documentId, UUID kbId, String title, String sourceUri) {
    }

    record SearchRequest(UUID orgId, List<UUID> kbIds, String query, Integer topK, Double minScore, String source) {
    }

    private final RestClient client;

    public KnowledgeClient(InternalClients clients, @Value("${resolvex.services.knowledge-url}") String url) {
        this.client = clients.create(url, Duration.ofSeconds(8));
    }

    public List<Hit> search(UUID orgId, List<String> kbIds, String query, int topK, Double minScore) {
        try {
            List<UUID> ids = kbIds == null ? List.of() : kbIds.stream().map(UUID::fromString).toList();
            List<Hit> hits = client.post().uri("/internal/search")
                    .body(new SearchRequest(orgId, ids, query, topK, minScore, "chat"))
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {
                    });
            return hits == null ? List.of() : hits;
        } catch (RestClientException | IllegalArgumentException e) {
            log.warn("Knowledge search failed, answering without context: {}", e.getMessage());
            return List.of();
        }
    }
}

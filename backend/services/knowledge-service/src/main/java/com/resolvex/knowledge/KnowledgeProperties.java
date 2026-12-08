package com.resolvex.knowledge;

import java.util.Arrays;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "resolvex.knowledge")
public record KnowledgeProperties(String vectorStore, String embeddingProvider, String bedrockEmbeddingModel,
                                  String awsRegion, int chunkSize, int chunkOverlap, int maxDocumentChars,
                                  String urlAllowlist) {

    public Set<String> allowedHosts() {
        if (urlAllowlist == null || urlAllowlist.isBlank()) {
            return Set.of();
        }
        return Arrays.stream(urlAllowlist.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(String::toLowerCase)
                .collect(Collectors.toUnmodifiableSet());
    }
}

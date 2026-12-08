package com.resolvex.knowledge.embed;

import com.resolvex.knowledge.KnowledgeProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class EmbeddingConfig {

    private static final Logger log = LoggerFactory.getLogger(EmbeddingConfig.class);

    @Bean
    EmbeddingClient embeddingClient(KnowledgeProperties props) {
        if ("bedrock".equalsIgnoreCase(props.embeddingProvider())) {
            log.info("Using Amazon Bedrock embeddings ({}, region {})", props.bedrockEmbeddingModel(), props.awsRegion());
            return new BedrockTitanEmbeddingClient(props.awsRegion(), props.bedrockEmbeddingModel());
        }
        log.warn("Using local hashing embeddings - lexical matching only. Set EMBEDDING_PROVIDER=bedrock for production.");
        return new HashingEmbeddingClient();
    }
}

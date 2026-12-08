package com.resolvex.conversation.llm;

import com.anthropic.bedrock.backends.BedrockMantleBackend;
import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.resolvex.conversation.ConversationProperties;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
public class LlmConfig {

    private static final Logger log = LoggerFactory.getLogger(LlmConfig.class);

    @Bean
    LlmClient llmClient(ConversationProperties props) {
        String provider = props.llmProvider() == null ? "auto" : props.llmProvider().toLowerCase();
        if ("auto".equals(provider)) {
            boolean hasKey = System.getenv("ANTHROPIC_API_KEY") != null && !System.getenv("ANTHROPIC_API_KEY").isBlank();
            provider = hasKey ? "anthropic" : "offline";
        }
        switch (provider) {
            case "anthropic" -> {
                AnthropicClient client = AnthropicOkHttpClient.builder()
                        .fromEnv()
                        .timeout(Duration.ofSeconds(90))
                        .build();
                log.info("Chat runtime: Claude API (default model {}, effort {})", props.defaultModel(), props.effort());
                return new AnthropicLlmClient(client, "anthropic", props.effort(), props.maxToolIterations(), true);
            }
            case "bedrock" -> {
                AnthropicClient client = AnthropicOkHttpClient.builder()
                        .backend(BedrockMantleBackend.fromEnv())
                        .timeout(Duration.ofSeconds(90))
                        .build();
                log.info("Chat runtime: Claude on Amazon Bedrock (default model {}, effort {})", props.defaultModel(),
                        props.effort());
                return new AnthropicLlmClient(client, "bedrock", props.effort(), props.maxToolIterations(), false);
            }
            default -> {
                log.warn("Chat runtime: OFFLINE mode (no LLM). Set ANTHROPIC_API_KEY or LLM_PROVIDER=bedrock for real answers.");
                return new OfflineLlmClient();
            }
        }
    }
}

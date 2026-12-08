package com.resolvex.conversation;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "resolvex.conversation")
public record ConversationProperties(
        String llmProvider,
        String defaultModel,
        String effort,
        int maxToolIterations,
        int historyMessages,
        String widgetSessionSecret,
        Duration widgetSessionTtl,
        String publicBaseUrl,
        int messagesPerMinute,
        int sessionsPerMinute) {
}

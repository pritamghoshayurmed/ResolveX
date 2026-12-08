package com.resolvex.conversation.runtime;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.resolvex.common.agent.RuntimeContracts.AgentRuntime;
import com.resolvex.common.agent.RuntimeContracts.WidgetRuntime;
import com.resolvex.common.client.InternalClients;
import com.resolvex.common.events.EventEnvelope;
import com.resolvex.common.events.Topics;
import com.resolvex.common.web.ApiException;
import java.time.Duration;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Read-through cache of published agent configs and widgets from agent-service. Entries expire after 30s
 * and are evicted immediately when agent-service announces a change on Kafka (every instance consumes
 * with its own group, so all caches are invalidated).
 */
@Component
public class AgentDirectory {

    private static final Logger log = LoggerFactory.getLogger(AgentDirectory.class);

    private final RestClient client;
    private final Cache<String, WidgetRuntime> widgets = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofSeconds(30)).maximumSize(10_000).build();
    private final Cache<UUID, AgentRuntime> agents = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofSeconds(30)).maximumSize(10_000).build();

    public AgentDirectory(InternalClients clients, @Value("${resolvex.services.agent-url}") String agentUrl) {
        this.client = clients.create(agentUrl, Duration.ofSeconds(5));
    }

    public Optional<WidgetRuntime> widget(String publicKey) {
        WidgetRuntime cached = widgets.getIfPresent(publicKey);
        if (cached != null) {
            return Optional.of(cached);
        }
        try {
            WidgetRuntime widget = client.get().uri("/internal/widgets/by-key/{key}", publicKey).retrieve()
                    .onStatus(HttpStatusCode::is4xxClientError, (req, res) -> {
                        throw new NotFound();
                    })
                    .body(WidgetRuntime.class);
            if (widget != null) {
                widgets.put(publicKey, widget);
                agents.put(widget.agentId(), widget.agent());
            }
            return Optional.ofNullable(widget);
        } catch (NotFound e) {
            return Optional.empty();
        } catch (RestClientException e) {
            log.warn("agent-service unavailable: {}", e.getMessage());
            throw ApiException.unavailable("agent_service_unavailable", "Support is temporarily unavailable.");
        }
    }

    public AgentRuntime agent(UUID agentId) {
        AgentRuntime cached = agents.getIfPresent(agentId);
        if (cached != null) {
            return cached;
        }
        try {
            AgentRuntime agent = client.get().uri("/internal/agents/{id}/runtime", agentId).retrieve()
                    .body(AgentRuntime.class);
            if (agent != null) {
                agents.put(agentId, agent);
            }
            return agent;
        } catch (RestClientException e) {
            log.warn("agent-service unavailable: {}", e.getMessage());
            throw ApiException.unavailable("agent_service_unavailable", "Support is temporarily unavailable.");
        }
    }

    @KafkaListener(topics = Topics.AGENTS,
            groupId = "conversation-service.cache-#{T(java.util.UUID).randomUUID()}",
            properties = "auto.offset.reset=latest")
    public void onAgentEvent(String message) {
        EventEnvelope envelope = EventEnvelope.parse(message);
        Object agentId = envelope.payload().get("agent_id");
        if (agentId != null) {
            agents.invalidate(UUID.fromString(agentId.toString()));
        }
        // Widget keys are not in every payload and rotations must take effect at once: drop all widgets.
        widgets.invalidateAll();
    }

    private static final class NotFound extends RuntimeException {
        NotFound() {
            super(null, null, false, false);
        }
    }
}

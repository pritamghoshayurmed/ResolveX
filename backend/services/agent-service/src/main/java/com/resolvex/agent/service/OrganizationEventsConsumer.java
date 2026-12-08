package com.resolvex.agent.service;

import com.resolvex.common.events.EventEnvelope;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import java.util.Map;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/** Provisions a draft chat agent and voice agent for every new organization. */
@Component
public class OrganizationEventsConsumer {

    private final AgentService agents;

    public OrganizationEventsConsumer(AgentService agents) {
        this.agents = agents;
    }

    @KafkaListener(topics = Topics.ORGANIZATIONS, groupId = "agent-service.organizations")
    public void onEvent(String message) {
        EventEnvelope envelope = EventEnvelope.parse(message);
        if (EventTypes.ORG_CREATED.equals(envelope.type())) {
            Map<String, Object> payload = envelope.payload();
            // Inserts are idempotent (unique org_id + type), so redelivery is safe without a marker.
            agents.provisionDefaults(envelope.orgId(), String.valueOf(payload.getOrDefault("name", "")));
        }
    }
}

package com.resolvex.conversation.runtime;

import com.resolvex.common.events.EventPublisher;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import com.resolvex.common.json.Json;
import com.resolvex.conversation.api.Dtos.MessageDto;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Typed helpers over the outbox for conversation-domain events (must run inside a transaction). */
@Component
public class ConversationEvents {

    private final EventPublisher events;

    public ConversationEvents(EventPublisher events) {
        this.events = events;
    }

    public void messageCreated(UUID orgId, UUID conversationId, String channel, MessageDto message) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("conversation_id", conversationId);
        payload.put("channel", channel);
        payload.put("message", Json.toMap(message));
        events.publish(Topics.CONVERSATIONS, EventTypes.MESSAGE_CREATED, orgId, conversationId, payload);
    }

    public void started(UUID orgId, UUID conversationId, UUID agentId, String channel) {
        events.publish(Topics.CONVERSATIONS, EventTypes.CONVERSATION_STARTED, orgId, conversationId,
                Map.of("conversation_id", conversationId, "agent_id", agentId, "channel", channel));
    }

    public void updated(UUID orgId, UUID conversationId, String status, UUID assignedUserId) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("conversation_id", conversationId);
        payload.put("status", status);
        payload.put("assigned_user_id", assignedUserId);
        events.publish(Topics.CONVERSATIONS, EventTypes.CONVERSATION_UPDATED, orgId, conversationId, payload);
    }

    public void handoffCreated(UUID orgId, UUID conversationId, UUID handoffId, String reason) {
        events.publish(Topics.CONVERSATIONS, EventTypes.HANDOFF_CREATED, orgId, conversationId, Map.of(
                "conversation_id", conversationId, "handoff_id", handoffId, "reason", reason, "status", "handed_off"));
    }

    public void usage(UUID orgId, String metric, double quantity, Map<String, Object> dimensions) {
        events.usage(orgId, metric, quantity, dimensions);
    }

    public EventPublisher raw() {
        return events;
    }
}

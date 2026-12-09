package com.resolvex.accounts.notifications;

import com.resolvex.accounts.webhooks.WebhookEvents;
import com.resolvex.accounts.webhooks.WebhookService;
import com.resolvex.accounts.webhooks.WebhookStore;
import com.resolvex.common.events.EventEnvelope;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import java.util.Map;
import java.util.Set;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Turns domain events from every service into the workspace notification feed and queued webhook
 * deliveries. Both writes are idempotent on the event id, so Kafka redelivery is harmless.
 */
@Component
public class EventFanoutConsumer {

    private static final Set<String> CALL_PROBLEMS = Set.of("missed", "no_answer", "failed", "busy", "cancelled");

    private final NotificationStore notifications;
    private final WebhookStore webhooks;
    private final TransactionTemplate tx;

    public EventFanoutConsumer(NotificationStore notifications, WebhookStore webhooks, TransactionTemplate tx) {
        this.notifications = notifications;
        this.webhooks = webhooks;
        this.tx = tx;
    }

    @KafkaListener(topics = {Topics.CONVERSATIONS, Topics.CALLS, Topics.KNOWLEDGE, Topics.ORGANIZATIONS},
            groupId = "accounts-service.fanout")
    public void onEvent(String message) {
        EventEnvelope event = EventEnvelope.parse(message);
        if (event.orgId() == null) {
            return;
        }
        tx.executeWithoutResult(status -> {
            notify(event);
            enqueueWebhooks(event);
        });
    }

    private void enqueueWebhooks(EventEnvelope event) {
        if (!WebhookEvents.isKnown(event.type())) {
            return;
        }
        String body = null;
        for (WebhookStore.Endpoint endpoint : webhooks.activeEndpoints(event.orgId())) {
            if (WebhookEvents.subscribed(endpoint.events(), event.type())) {
                if (body == null) {
                    body = WebhookService.envelope(event.id(), event.type(), event.orgId(), event.occurredAt(),
                            event.payload());
                }
                webhooks.enqueue(event.orgId(), endpoint.id(), event.id(), event.type(), body);
            }
        }
    }

    private void notify(EventEnvelope event) {
        Map<String, Object> p = event.payload() == null ? Map.of() : event.payload();
        switch (event.type()) {
            case EventTypes.HANDOFF_CREATED -> save(event, "conversation", "Customer needs a human",
                    handoffReason(text(p, "reason", "")),
                    "/conversations?id=" + text(p, "conversation_id", ""));
            case EventTypes.TICKET_CREATED -> save(event, "ticket",
                    "New " + text(p, "priority", "") + " ticket #" + text(p, "number", "?"),
                    text(p, "subject", "") + ("ai".equals(text(p, "created_by", "")) ? " · created by AI" : ""),
                    "/tickets?id=" + text(p, "ticket_id", ""));
            case EventTypes.CALL_ENDED -> {
                String status = text(p, "status", "");
                if (CALL_PROBLEMS.contains(status)) {
                    save(event, "call", "Call " + status.replace('_', ' '),
                            capitalize(text(p, "direction", "")) + " call did not connect.", "/calls");
                }
            }
            case EventTypes.DOCUMENT_INDEXED -> save(event, "document", "Document ready",
                    text(p, "title", "A document") + " was indexed into " + text(p, "chunk_count", "0") + " chunks.",
                    "/knowledge-base");
            case EventTypes.DOCUMENT_FAILED -> save(event, "document", "Document failed to index",
                    text(p, "title", "A document") + ": " + text(p, "error", "unknown error"), "/knowledge-base");
            case EventTypes.MEMBER_JOINED -> save(event, "team", "New team member",
                    text(p, "full_name", "Someone") + " joined the workspace.", "/team");
            default -> {
                // not surfaced in the feed
            }
        }
    }

    private void save(EventEnvelope event, String category, String title, String detail, String link) {
        notifications.insert(event.id(), event.orgId(), event.type(), category, title.replaceAll("\\s+", " ").trim(),
                detail.length() > 300 ? detail.substring(0, 300) : detail, link, event.occurredAt());
    }

    private static String text(Map<String, Object> payload, String key, String fallback) {
        Object value = payload.get(key);
        return value == null || value.toString().isBlank() ? fallback : value.toString();
    }

    /** Reason codes from the chat runtime: handoff_to_human tool values, or "keyword:<word>". */
    static String handoffReason(String reason) {
        if (reason.startsWith("keyword:")) {
            return "Customer asked for a person (\"" + reason.substring("keyword:".length()) + "\").";
        }
        return switch (reason) {
            case "customer_request" -> "Customer asked to talk to a person.";
            case "low_confidence" -> "The AI was not confident enough to answer.";
            case "negative_sentiment" -> "The customer seems frustrated.";
            case "complex_issue" -> "The issue needs a human to resolve.";
            default -> "The AI handed a conversation to your team.";
        };
    }

    private static String capitalize(String value) {
        return value.isEmpty() ? "A" : Character.toUpperCase(value.charAt(0)) + value.substring(1);
    }
}

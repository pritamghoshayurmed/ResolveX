package com.resolvex.accounts.webhooks;

import com.resolvex.accounts.api.Dtos.WebhookEventType;
import com.resolvex.common.events.EventTypes;
import java.util.List;

/** Domain events customers can subscribe to; the names are the internal event types, unchanged. */
public final class WebhookEvents {

    public static final String ALL = "*";
    public static final String TEST = "webhook.test";

    public static final List<WebhookEventType> CATALOG = List.of(
            new WebhookEventType(EventTypes.CONVERSATION_STARTED, "Conversations", "A visitor started a conversation"),
            new WebhookEventType(EventTypes.MESSAGE_CREATED, "Conversations", "A message was added to a conversation"),
            new WebhookEventType(EventTypes.HANDOFF_CREATED, "Conversations", "The AI handed a conversation to a human"),
            new WebhookEventType(EventTypes.CONVERSATION_UPDATED, "Conversations", "A conversation's status or assignee changed"),
            new WebhookEventType(EventTypes.TICKET_CREATED, "Tickets", "A ticket was created by the AI or a teammate"),
            new WebhookEventType(EventTypes.CALL_STARTED, "Calls", "A voice call started"),
            new WebhookEventType(EventTypes.CALL_ENDED, "Calls", "A voice call ended"),
            new WebhookEventType(EventTypes.DOCUMENT_INDEXED, "Knowledge", "A knowledge document finished indexing"),
            new WebhookEventType(EventTypes.DOCUMENT_FAILED, "Knowledge", "A knowledge document failed to index"),
            new WebhookEventType(EventTypes.MEMBER_JOINED, "Team", "A member joined the workspace"),
            new WebhookEventType(EventTypes.MEMBER_REMOVED, "Team", "A member was removed from the workspace"));

    private WebhookEvents() {
    }

    public static boolean isKnown(String type) {
        return ALL.equals(type) || CATALOG.stream().anyMatch(e -> e.type().equals(type));
    }

    public static boolean subscribed(List<String> events, String type) {
        return events.contains(ALL) || events.contains(type);
    }
}

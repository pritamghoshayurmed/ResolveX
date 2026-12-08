package com.resolvex.common.events;

/** Event type names, grouped by producing service. */
public final class EventTypes {

    // accounts-service
    public static final String ORG_CREATED = "organization.created";
    public static final String ORG_UPDATED = "organization.updated";
    public static final String MEMBER_JOINED = "member.joined";
    public static final String MEMBER_REMOVED = "member.removed";

    // audit (any service)
    public static final String AUDIT_RECORDED = "audit.recorded";

    // agent-service
    public static final String AGENT_CREATED = "agent.created";
    public static final String AGENT_PUBLISHED = "agent.published";
    public static final String AGENT_STATUS_CHANGED = "agent.status_changed";
    public static final String WIDGET_CHANGED = "widget.changed";

    // knowledge-service
    public static final String DOCUMENT_INGEST_REQUESTED = "kb.document.ingest_requested";
    public static final String DOCUMENT_INDEXED = "kb.document.indexed";
    public static final String DOCUMENT_FAILED = "kb.document.failed";

    // conversation-service
    public static final String CONVERSATION_STARTED = "conversation.started";
    public static final String MESSAGE_CREATED = "conversation.message_created";
    public static final String HANDOFF_CREATED = "conversation.handoff_created";
    public static final String CONVERSATION_UPDATED = "conversation.updated";
    public static final String TICKET_CREATED = "ticket.created";

    // voice-service
    public static final String CALL_STARTED = "call.started";
    public static final String CALL_ENDED = "call.ended";

    // usage (any runtime service)
    public static final String USAGE_RECORDED = "usage.recorded";

    private EventTypes() {
    }
}

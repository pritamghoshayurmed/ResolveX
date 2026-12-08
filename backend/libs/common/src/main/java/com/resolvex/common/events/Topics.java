package com.resolvex.common.events;

import java.util.List;

/** Kafka topics. Every event is wrapped in an {@link EventEnvelope}; keys are the aggregate id. */
public final class Topics {

    /** Organization and membership lifecycle (accounts-service). */
    public static final String ORGANIZATIONS = "resolvex.organizations";
    /** Audit trail from every service; accounts-service stores it. */
    public static final String AUDIT = "resolvex.audit";
    /** Agent publish/toggle and widget changes (agent-service). */
    public static final String AGENTS = "resolvex.agents";
    /** Document ingestion work queue (knowledge-service). */
    public static final String KB_INGESTION = "resolvex.kb.ingestion";
    /** Knowledge base status changes (knowledge-service). */
    public static final String KNOWLEDGE = "resolvex.knowledge";
    /** Conversation, message and handoff events (conversation-service). */
    public static final String CONVERSATIONS = "resolvex.conversations";
    /** Call lifecycle events (voice-service). */
    public static final String CALLS = "resolvex.calls";
    /** Metered usage (all runtime services); analytics-service aggregates it. */
    public static final String USAGE = "resolvex.usage";

    public static final List<String> ALL = List.of(
            ORGANIZATIONS, AUDIT, AGENTS, KB_INGESTION, KNOWLEDGE, CONVERSATIONS, CALLS, USAGE);

    private Topics() {
    }
}

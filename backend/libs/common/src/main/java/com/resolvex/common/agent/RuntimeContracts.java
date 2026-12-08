package com.resolvex.common.agent;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Internal API contracts served by agent-service under {@code /internal/**}. */
public final class RuntimeContracts {

    private RuntimeContracts() {
    }

    /**
     * The configuration live traffic runs on: always a published, immutable version.
     *
     * @param online true when the agent is published and toggled on
     */
    public record AgentRuntime(UUID agentId, UUID orgId, String type, String name, String status, boolean online,
                               UUID versionId, Integer version, AgentConfig config) {
    }

    /** A widget resolved from its public key, with the agent it fronts. */
    public record WidgetRuntime(UUID widgetId, UUID orgId, UUID agentId, String name, String publicKey, String status,
                                List<String> allowedOrigins, Map<String, Object> appearance, String greeting,
                                AgentRuntime agent) {
    }
}

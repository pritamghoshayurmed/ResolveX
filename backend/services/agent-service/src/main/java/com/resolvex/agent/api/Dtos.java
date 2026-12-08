package com.resolvex.agent.api;

import com.resolvex.common.agent.AgentConfig;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Shapes from frontend/src/lib/support-types.ts (Agent, AgentVersion, Widget). */
public final class Dtos {

    private Dtos() {
    }

    public record AgentDto(UUID id, UUID orgId, String name, String type, String status, AgentConfig draftConfig,
                           UUID publishedVersionId, Integer publishedVersion, Instant createdAt, Instant updatedAt) {
    }

    public record AgentVersionDto(UUID id, UUID agentId, int version, AgentConfig config, String changelog,
                                  Instant createdAt, Instant publishedAt) {
    }

    public record CreateAgentRequest(@NotNull @Pattern(regexp = "chat|voice") String type,
                                     @NotBlank @Size(max = 80) String name) {
    }

    public record PublishRequest(@Size(max = 500) String changelog) {
    }

    public record ToggleRequest(@NotNull Boolean online) {
    }

    public record WidgetDto(UUID id, UUID orgId, UUID agentId, String name, String publicKey, String status,
                            List<String> allowedOrigins, Map<String, Object> appearance, String greeting,
                            Instant createdAt, Instant updatedAt) {
    }

    public record CreateWidgetRequest(@NotNull UUID agentId, @Size(max = 80) String name,
                                      @Size(max = 50) List<@Size(max = 300) String> allowedOrigins,
                                      @Size(max = 500) String greeting, Map<String, Object> appearance) {
    }

    public record UpdateWidgetRequest(@Size(max = 80) String name, @Pattern(regexp = "active|disabled") String status,
                                      @Size(max = 50) List<@Size(max = 300) String> allowedOrigins,
                                      @Size(max = 500) String greeting, Map<String, Object> appearance) {
    }

    public record ToolDto(String id, String name, String description, String category, boolean builtIn) {
    }
}

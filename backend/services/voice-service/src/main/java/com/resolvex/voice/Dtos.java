package com.resolvex.voice;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Shapes from frontend/src/lib/support-types.ts (Call, VoiceSession) plus the voice-worker contract. */
public final class Dtos {

    private Dtos() {
    }

    public record CallDto(UUID id, UUID orgId, UUID conversationId, UUID agentId, String direction, String status,
                          String fromNumber, String toNumber, String livekitRoom, Instant startedAt, Instant endedAt,
                          int durationSec, String disposition, String summary) {
    }

    public record CallDetail(CallDto call, List<Map<String, Object>> transcript, String recordingUrl) {
    }

    public record VoiceSession(String roomName, String url, String token, UUID callId) {
    }

    public record TestSessionRequest(@NotNull UUID agentId) {
    }

    public record OutboundCallRequest(@NotNull UUID agentId,
                                      @NotNull @Pattern(regexp = "\\+[1-9][0-9]{6,14}", message = "Use E.164 format, e.g. +14155550100")
                                      String toNumber,
                                      @Pattern(regexp = "\\+[1-9][0-9]{6,14}") String fromNumber) {
    }

    public record PhoneNumberDto(UUID id, String e164, UUID agentId, String label, Instant createdAt) {
    }

    public record PhoneNumberRequest(@NotNull @Pattern(regexp = "\\+[1-9][0-9]{6,14}") String e164, UUID agentId,
                                     @Size(max = 80) String label) {
    }

    // ---- voice worker contract (/internal/**)

    /** Sent by the worker when a call lands in a room it was dispatched to. */
    public record InboundCallRequest(@NotNull String room, String fromNumber, String toNumber) {
    }

    /** Everything the worker needs to run the call; the config is an immutable published version. */
    public record CallRuntime(UUID callId, UUID orgId, String direction,
                              com.resolvex.common.agent.RuntimeContracts.AgentRuntime agent) {
    }

    /**
     * @param type one of {@code answered}, {@code transcript} (role + text), {@code transferred}, {@code ended}
     *             (disposition, summary), {@code recording} (url)
     */
    public record CallEvent(@NotNull @Pattern(regexp = "answered|transcript|transferred|ended|recording") String type,
                            String role, @Size(max = 8000) String text, String disposition,
                            @Size(max = 4000) String summary, String recordingUrl) {
    }

    public record SearchRequest(@NotNull @Size(min = 1, max = 2000) String query, Integer topK) {
    }
}

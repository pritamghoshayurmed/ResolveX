package com.resolvex.conversation.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Shapes from frontend/src/lib/support-types.ts (Conversation, Message, Handoff, Widget* and Public*). */
public final class Dtos {

    private Dtos() {
    }

    public record MessageDto(UUID id, String role, String content, List<Map<String, Object>> citations,
                             Instant createdAt) {
    }

    public record ConversationDto(UUID id, UUID orgId, UUID agentId, UUID widgetId, UUID contactId, String channel,
                                  String status, String resolution, UUID assignedUserId, String subject,
                                  String sentiment, String intent, int messageCount, Instant startedAt,
                                  Instant lastMessageAt, Instant endedAt, String contactName) {
    }

    public record ConversationDetail(UUID id, UUID orgId, UUID agentId, UUID widgetId, UUID contactId, String channel,
                                     String status, String resolution, UUID assignedUserId, String subject,
                                     String sentiment, String intent, int messageCount, Instant startedAt,
                                     Instant lastMessageAt, Instant endedAt, ContactDto contact,
                                     List<MessageDto> messages) {
        public static ConversationDetail of(ConversationDto c, ContactDto contact, List<MessageDto> messages) {
            return new ConversationDetail(c.id(), c.orgId(), c.agentId(), c.widgetId(), c.contactId(), c.channel(),
                    c.status(), c.resolution(), c.assignedUserId(), c.subject(), c.sentiment(), c.intent(),
                    c.messageCount(), c.startedAt(), c.lastMessageAt(), c.endedAt(), contact, messages);
        }
    }

    public record ContactDto(UUID id, String visitorId, String name, String email, String phone,
                             Map<String, Object> attributes, Instant lastSeenAt) {
    }

    public record ConversationList(List<ConversationDto> items, long total, int page, int perPage) {
    }

    public record NamedCount(String name, long count) {
    }

    public record DailyConversations(LocalDate date, long conversations, long handoffs, long resolvedByAi) {
    }

    /** Aggregates over conversations started in the last {@code days} days. */
    public record ConversationStats(int days, long total, long open, long handedOff, long resolved,
                                    long resolvedByAi, long resolvedByHuman, Double avgResponseMs,
                                    List<DailyConversations> daily, List<NamedCount> topIntents,
                                    List<NamedCount> channels) {
    }

    public record HandoffDto(UUID id, UUID conversationId, String reason, String status, UUID assignedUserId,
                             String summary, Instant createdAt) {
    }

    public record ReplyRequest(@NotBlank @Size(max = 4000) String content) {
    }

    public record ResolveRequest(@Pattern(regexp = "ai|human|unresolved") String resolution) {
    }

    // ---- public widget API

    public record WidgetConfig(UUID widgetId, String agentName, String greeting, List<String> suggestedMessages,
                               Map<String, Object> appearance, String embedSnippet) {
    }

    public record WidgetSessionRequest(@NotBlank @Size(max = 100) String publicKey,
                                       @Size(max = 100) String visitorId,
                                       @Size(max = 2000) String pageUrl,
                                       Map<String, Object> visitor) {
    }

    public record WidgetSession(String sessionToken, Instant expiresAt, UUID conversationId, UUID widgetId,
                                WidgetConfig config) {
    }

    public record PublicMessageRequest(@NotBlank @Size(max = 4000) String content,
                                       @Size(max = 100) String clientMessageId) {
    }

    public record PublicChatResponse(UUID conversationId, MessageDto userMessage, MessageDto assistantMessage,
                                     boolean handoff) {
    }

    // ---- tickets

    public record TicketDto(UUID id, long number, UUID conversationId, UUID contactId, String subject,
                            String description, String priority, String status, UUID assigneeUserId, String createdBy,
                            List<String> tags, Instant createdAt, Instant updatedAt, String channel,
                            String contactName, String contactEmail, String contactPhone) {
    }

    public record DailyTickets(LocalDate date, long created, long resolved) {
    }

    public record TicketStats(long total, Map<String, Long> byStatus, Map<String, Long> byPriority,
                              List<DailyTickets> daily) {
    }

    public record TicketList(List<TicketDto> items, long total, int page, int perPage) {
    }

    public record CreateTicketRequest(@NotBlank @Size(max = 200) String subject, @Size(max = 10_000) String description,
                                      @Pattern(regexp = "low|medium|high|urgent") String priority,
                                      UUID conversationId, UUID assigneeUserId,
                                      @Size(max = 20) List<@Size(max = 40) String> tags) {
    }

    public record UpdateTicketRequest(@Size(min = 1, max = 200) String subject, @Size(max = 10_000) String description,
                                      @Pattern(regexp = "low|medium|high|urgent") String priority,
                                      @Pattern(regexp = "open|pending|resolved|closed") String status,
                                      UUID assigneeUserId, @Size(max = 20) List<@Size(max = 40) String> tags) {
    }
}

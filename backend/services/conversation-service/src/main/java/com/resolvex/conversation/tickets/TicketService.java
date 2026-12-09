package com.resolvex.conversation.tickets;

import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.events.EventPublisher;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import com.resolvex.common.security.CurrentUser;
import com.resolvex.common.web.ApiException;
import com.resolvex.common.web.Paging;
import com.resolvex.conversation.api.Dtos.CreateTicketRequest;
import com.resolvex.conversation.api.Dtos.TicketDto;
import com.resolvex.conversation.api.Dtos.TicketList;
import com.resolvex.conversation.api.Dtos.TicketStats;
import com.resolvex.conversation.api.Dtos.UpdateTicketRequest;
import com.resolvex.conversation.store.ConversationStore;
import com.resolvex.conversation.store.TicketStore;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TicketService {

    private final TicketStore tickets;
    private final ConversationStore conversations;
    private final EventPublisher events;

    public TicketService(TicketStore tickets, ConversationStore conversations, EventPublisher events) {
        this.tickets = tickets;
        this.conversations = conversations;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public TicketList list(UUID orgId, String status, String priority, String query, Integer page,
                           Integer perPage) {
        int p = Paging.page(page);
        int size = Paging.perPage(perPage, 25);
        return new TicketList(tickets.list(orgId, status, priority, query, size, Paging.offset(p, size)),
                tickets.count(orgId, status, priority, query), p, size);
    }

    @Transactional(readOnly = true)
    public TicketStats stats(UUID orgId, int days) {
        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (String status : List.of("open", "pending", "resolved", "closed")) {
            byStatus.put(status, 0L);
        }
        byStatus.putAll(tickets.countBy(orgId, "status"));
        Map<String, Long> byPriority = new LinkedHashMap<>();
        for (String priority : List.of("low", "medium", "high", "urgent")) {
            byPriority.put(priority, 0L);
        }
        byPriority.putAll(tickets.countBy(orgId, "priority"));
        long total = byStatus.values().stream().mapToLong(Long::longValue).sum();
        return new TicketStats(total, byStatus, byPriority, tickets.daily(orgId, days));
    }

    @Transactional(readOnly = true)
    public TicketDto get(UUID orgId, UUID id) {
        return tickets.find(orgId, id).orElseThrow(() -> ApiException.notFound("Ticket"));
    }

    @Transactional
    public TicketDto create(CurrentUser user, CreateTicketRequest request) {
        UUID contactId = null;
        if (request.conversationId() != null) {
            contactId = conversations.find(user.orgId(), request.conversationId())
                    .orElseThrow(() -> ApiException.validation("conversation_id", "Unknown conversation."))
                    .contactId();
        }
        UUID id = UUID.randomUUID();
        tickets.insert(id, user.orgId(), request.conversationId(), contactId, request.subject().trim(),
                request.description(), request.priority() == null ? "medium" : request.priority(),
                request.assigneeUserId(), user.userId().toString(), request.tags());
        TicketDto ticket = get(user.orgId(), id);
        created(user.orgId(), ticket);
        events.audit(AuditEvent.by(user, "ticket.created", "ticket", id, Map.of("number", ticket.number())));
        return ticket;
    }

    /** Called by the chat runtime's {@code create_ticket} tool. */
    @Transactional
    public TicketDto createFromAi(UUID orgId, UUID conversationId, UUID contactId, String subject, String description,
                                  String priority) {
        UUID id = UUID.randomUUID();
        String p = priority != null && priority.matches("low|medium|high|urgent") ? priority : "medium";
        tickets.insert(id, orgId, conversationId, contactId, truncate(subject, 200), truncate(description, 10_000), p,
                null, "ai", java.util.List.of("ai-created"));
        TicketDto ticket = get(orgId, id);
        created(orgId, ticket);
        return ticket;
    }

    @Transactional
    public TicketDto update(CurrentUser user, UUID id, UpdateTicketRequest request) {
        get(user.orgId(), id);
        tickets.update(user.orgId(), id, request.subject(), request.description(), request.priority(), request.status(),
                request.assigneeUserId(), request.tags());
        events.audit(AuditEvent.by(user, "ticket.updated", "ticket", id, Map.of()));
        return get(user.orgId(), id);
    }

    private void created(UUID orgId, TicketDto ticket) {
        events.publish(Topics.CONVERSATIONS, EventTypes.TICKET_CREATED, orgId, ticket.id(), Map.of(
                "ticket_id", ticket.id(), "number", ticket.number(), "subject", ticket.subject(),
                "priority", ticket.priority(), "created_by", ticket.createdBy()));
    }

    private static String truncate(String value, int max) {
        if (value == null) {
            return "";
        }
        return value.length() > max ? value.substring(0, max) : value;
    }
}

package com.resolvex.conversation.inbox;

import com.resolvex.common.security.CurrentUser;
import com.resolvex.conversation.api.Dtos.ConversationDetail;
import com.resolvex.conversation.api.Dtos.ConversationDto;
import com.resolvex.conversation.api.Dtos.ConversationList;
import com.resolvex.conversation.api.Dtos.ConversationStats;
import com.resolvex.conversation.api.Dtos.CreateTicketRequest;
import com.resolvex.conversation.api.Dtos.HandoffDto;
import com.resolvex.conversation.api.Dtos.MessageDto;
import com.resolvex.conversation.api.Dtos.ReplyRequest;
import com.resolvex.conversation.api.Dtos.ResolveRequest;
import com.resolvex.conversation.api.Dtos.TicketDto;
import com.resolvex.conversation.api.Dtos.TicketList;
import com.resolvex.conversation.api.Dtos.TicketStats;
import com.resolvex.conversation.api.Dtos.UpdateTicketRequest;
import com.resolvex.conversation.store.ConversationStore.ConversationFilter;
import com.resolvex.conversation.tickets.TicketService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class InboxController {

    private final InboxService inbox;
    private final TicketService tickets;

    public InboxController(InboxService inbox, TicketService tickets) {
        this.inbox = inbox;
        this.tickets = tickets;
    }

    @GetMapping("/v1/conversations")
    @PreAuthorize("@perm.has('conversations:read')")
    public ConversationList list(@RequestParam(required = false) String status,
                                 @RequestParam(required = false) String channel,
                                 @RequestParam(required = false) String q,
                                 @RequestParam(name = "assigned_to_me", required = false) Boolean assignedToMe,
                                 @RequestParam(required = false) Integer days,
                                 @RequestParam(required = false) Integer page,
                                 @RequestParam(name = "per_page", required = false) Integer perPage) {
        CurrentUser user = CurrentUser.get();
        UUID assignee = Boolean.TRUE.equals(assignedToMe) ? user.userId() : null;
        return inbox.list(user.orgId(), new ConversationFilter(status, channel, q, assignee,
                days == null ? null : clampDays(days)), page, perPage);
    }

    @GetMapping("/v1/conversations/{id}")
    @PreAuthorize("@perm.has('conversations:read')")
    public ConversationDetail get(@PathVariable UUID id) {
        return inbox.get(CurrentUser.get().orgId(), id);
    }

    @PostMapping("/v1/conversations/{id}/takeover")
    @PreAuthorize("@perm.has('conversations:manage')")
    public ConversationDto takeover(@PathVariable UUID id) {
        return inbox.takeover(CurrentUser.get(), id);
    }

    @PostMapping("/v1/conversations/{id}/reply")
    @PreAuthorize("@perm.has('conversations:manage')")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageDto reply(@PathVariable UUID id, @Valid @RequestBody ReplyRequest request) {
        return inbox.reply(CurrentUser.get(), id, request.content());
    }

    @PostMapping("/v1/conversations/{id}/resolve")
    @PreAuthorize("@perm.has('conversations:manage')")
    public ConversationDto resolve(@PathVariable UUID id, @Valid @RequestBody(required = false) ResolveRequest request) {
        return inbox.resolve(CurrentUser.get(), id, request == null ? null : request.resolution());
    }

    @GetMapping("/v1/handoffs")
    @PreAuthorize("@perm.has('conversations:read')")
    public List<HandoffDto> handoffs(@RequestParam(required = false) String status) {
        return inbox.handoffs(CurrentUser.get().orgId(), status);
    }

    @GetMapping("/v1/conversations/stats")
    @PreAuthorize("@perm.has('conversations:read')")
    public ConversationStats conversationStats(@RequestParam(required = false) Integer days) {
        return inbox.stats(CurrentUser.get().orgId(), clampDays(days));
    }

    @GetMapping("/v1/tickets")
    @PreAuthorize("@perm.has('conversations:read')")
    public TicketList tickets(@RequestParam(required = false) String status,
                              @RequestParam(required = false) String priority,
                              @RequestParam(required = false) String q,
                              @RequestParam(required = false) Integer page,
                              @RequestParam(name = "per_page", required = false) Integer perPage) {
        return tickets.list(CurrentUser.get().orgId(), status, priority, q, page, perPage);
    }

    @GetMapping("/v1/tickets/stats")
    @PreAuthorize("@perm.has('conversations:read')")
    public TicketStats ticketStats(@RequestParam(required = false) Integer days) {
        return tickets.stats(CurrentUser.get().orgId(), clampDays(days));
    }

    @PostMapping("/v1/tickets")
    @PreAuthorize("@perm.has('conversations:manage')")
    @ResponseStatus(HttpStatus.CREATED)
    public TicketDto createTicket(@Valid @RequestBody CreateTicketRequest request) {
        return tickets.create(CurrentUser.get(), request);
    }

    @GetMapping("/v1/tickets/{id}")
    @PreAuthorize("@perm.has('conversations:read')")
    public TicketDto ticket(@PathVariable UUID id) {
        return tickets.get(CurrentUser.get().orgId(), id);
    }

    @PatchMapping("/v1/tickets/{id}")
    @PreAuthorize("@perm.has('conversations:manage')")
    public TicketDto updateTicket(@PathVariable UUID id, @Valid @RequestBody UpdateTicketRequest request) {
        return tickets.update(CurrentUser.get(), id, request);
    }

    private static int clampDays(Integer days) {
        return days == null ? 30 : Math.max(1, Math.min(days, 365));
    }
}

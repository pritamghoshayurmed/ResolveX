package com.resolvex.conversation.inbox;

import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.security.CurrentUser;
import com.resolvex.common.web.ApiException;
import com.resolvex.common.web.Paging;
import com.resolvex.conversation.api.Dtos.ConversationDetail;
import com.resolvex.conversation.api.Dtos.ConversationDto;
import com.resolvex.conversation.api.Dtos.ConversationList;
import com.resolvex.conversation.api.Dtos.ConversationStats;
import com.resolvex.conversation.api.Dtos.HandoffDto;
import com.resolvex.conversation.api.Dtos.MessageDto;
import com.resolvex.conversation.runtime.ConversationEvents;
import com.resolvex.conversation.store.ConversationStore;
import com.resolvex.conversation.store.ConversationStore.ConversationFilter;
import com.resolvex.conversation.store.ConversationStore.NewMessage;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The human side of support: list, take over, reply to and resolve conversations. */
@Service
public class InboxService {

    private static final Set<String> CLOSED = Set.of("resolved", "closed");

    private final ConversationStore store;
    private final ConversationEvents events;

    public InboxService(ConversationStore store, ConversationEvents events) {
        this.store = store;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public ConversationStats stats(UUID orgId, int days) {
        ConversationStore.Totals t = store.totals(orgId, days);
        return new ConversationStats(days, t.total(), t.open(), t.handedOff(), t.resolved(), t.resolvedByAi(),
                t.resolvedByHuman(), store.avgResponseMs(orgId, days), store.daily(orgId, days),
                store.grouped(orgId, days, "intent", 5), store.grouped(orgId, days, "channel", 10));
    }

    @Transactional(readOnly = true)
    public ConversationList list(UUID orgId, ConversationFilter filter, Integer page, Integer perPage) {
        int p = Paging.page(page);
        int size = Paging.perPage(perPage, 50);
        return new ConversationList(store.list(orgId, filter, size, Paging.offset(p, size)), store.count(orgId, filter),
                p, size);
    }

    @Transactional(readOnly = true)
    public ConversationDetail get(UUID orgId, UUID id) {
        ConversationDto conversation = store.find(orgId, id).orElseThrow(() -> ApiException.notFound("Conversation"));
        return ConversationDetail.of(conversation, store.contact(orgId, conversation.contactId()).orElse(null),
                store.messages(id));
    }

    @Transactional
    public ConversationDto takeover(CurrentUser user, UUID id) {
        ConversationDto conversation = store.lock(user.orgId(), id).orElseThrow(() -> ApiException.notFound("Conversation"));
        if (CLOSED.contains(conversation.status())) {
            throw ApiException.conflict("conversation_closed", "This conversation is already resolved.");
        }
        if ("in_progress".equals(conversation.status()) && conversation.assignedUserId() != null
                && !conversation.assignedUserId().equals(user.userId())) {
            throw ApiException.conflict("already_assigned", "Another team member is handling this conversation.");
        }
        doTakeover(user, conversation);
        return store.find(user.orgId(), id).orElseThrow();
    }

    @Transactional
    public MessageDto reply(CurrentUser user, UUID id, String content) {
        ConversationDto conversation = store.lock(user.orgId(), id).orElseThrow(() -> ApiException.notFound("Conversation"));
        if (CLOSED.contains(conversation.status())) {
            throw ApiException.conflict("conversation_closed", "This conversation is already resolved.");
        }
        if (!"in_progress".equals(conversation.status())) {
            doTakeover(user, conversation); // replying implies taking over, so the AI stops answering
        }
        MessageDto message = store.insertMessage(new NewMessage(UUID.randomUUID(), user.orgId(), id, "human",
                content.strip(), List.of(), List.of(), null, null, null, null, null, user.userId()));
        store.touch(id, null);
        events.messageCreated(user.orgId(), id, conversation.channel(), message);
        return message;
    }

    @Transactional
    public ConversationDto resolve(CurrentUser user, UUID id, String resolution) {
        ConversationDto conversation = store.lock(user.orgId(), id).orElseThrow(() -> ApiException.notFound("Conversation"));
        if (CLOSED.contains(conversation.status())) {
            return conversation;
        }
        String r = resolution == null ? "human" : resolution;
        store.resolve(id, r);
        store.resolveHandoffs(id);
        events.updated(user.orgId(), id, "resolved", conversation.assignedUserId());
        events.raw().audit(AuditEvent.by(user, "conversation.resolved", "conversation", id, Map.of("resolution", r)));
        return store.find(user.orgId(), id).orElseThrow();
    }

    @Transactional(readOnly = true)
    public List<HandoffDto> handoffs(UUID orgId, String status) {
        return store.handoffs(orgId, status);
    }

    private void doTakeover(CurrentUser user, ConversationDto conversation) {
        store.setStatus(conversation.id(), "in_progress", user.userId());
        store.acceptHandoffs(conversation.id(), user.userId());
        events.updated(user.orgId(), conversation.id(), "in_progress", user.userId());
        events.raw().audit(AuditEvent.by(user, "conversation.taken_over", "conversation", conversation.id(), Map.of()));
    }
}

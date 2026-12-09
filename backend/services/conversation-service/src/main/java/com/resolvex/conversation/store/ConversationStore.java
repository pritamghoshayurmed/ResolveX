package com.resolvex.conversation.store;

import com.resolvex.common.json.Db;
import com.resolvex.conversation.api.Dtos.ContactDto;
import com.resolvex.conversation.api.Dtos.ConversationDto;
import com.resolvex.conversation.api.Dtos.DailyConversations;
import com.resolvex.conversation.api.Dtos.HandoffDto;
import com.resolvex.conversation.api.Dtos.MessageDto;
import com.resolvex.conversation.api.Dtos.NamedCount;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class ConversationStore {

    /** A stored message plus the bookkeeping fields the API does not expose. */
    public record NewMessage(UUID id, UUID orgId, UUID conversationId, String role, String content,
                             List<Map<String, Object>> citations, List<Map<String, Object>> toolCalls, String model,
                             Integer inputTokens, Integer outputTokens, Integer latencyMs, String clientMessageId,
                             UUID authorUserId) {
        public static NewMessage simple(UUID orgId, UUID conversationId, String role, String content) {
            return new NewMessage(UUID.randomUUID(), orgId, conversationId, role, content, List.of(), List.of(), null,
                    null, null, null, null, null);
        }
    }

    /** {@code activeWithinDays}: only conversations with activity in the last N days; null for any time. */
    public record ConversationFilter(String status, String channel, String query, UUID assignedUserId,
                                     Integer activeWithinDays) {
    }

    private static final String LIST_FROM =
            "conversations c left join contacts ct on ct.id = c.contact_id";

    private final JdbcClient jdbc;

    public ConversationStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // ---------------------------------------------------------------- contacts

    public UUID upsertContact(UUID orgId, String visitorId, String name, String email, Map<String, Object> attributes) {
        return jdbc.sql("""
                        insert into contacts (id, org_id, visitor_id, name, email, attributes)
                        values (?, ?, ?, ?, ?, ?::jsonb)
                        on conflict (org_id, visitor_id) do update set
                          last_seen_at = now(),
                          name = coalesce(excluded.name, contacts.name),
                          email = coalesce(excluded.email, contacts.email),
                          attributes = contacts.attributes || excluded.attributes
                        returning id""")
                .params(UUID.randomUUID(), orgId, visitorId, name, email, Db.json(attributes == null ? Map.of() : attributes))
                .query(UUID.class).single();
    }

    public Optional<ContactDto> contact(UUID orgId, UUID contactId) {
        if (contactId == null) {
            return Optional.empty();
        }
        return jdbc.sql("select * from contacts where org_id = ? and id = ?").params(orgId, contactId)
                .query((rs, i) -> new ContactDto(Db.uuid(rs, "id"), rs.getString("visitor_id"), rs.getString("name"),
                        rs.getString("email"), rs.getString("phone"), Db.jsonMap(rs, "attributes"),
                        Db.instant(rs, "last_seen_at")))
                .optional();
    }

    // ---------------------------------------------------------------- conversations

    public void insertConversation(UUID id, UUID orgId, UUID agentId, UUID widgetId, UUID contactId, String channel) {
        jdbc.sql("""
                        insert into conversations (id, org_id, agent_id, widget_id, contact_id, channel)
                        values (?, ?, ?, ?, ?, ?)""")
                .params(id, orgId, agentId, widgetId, contactId, channel).update();
    }

    /** An open conversation the visitor can resume (same widget, active in the last 24 hours). */
    public Optional<UUID> resumable(UUID orgId, UUID widgetId, UUID contactId) {
        return jdbc.sql("""
                        select id from conversations
                        where org_id = ? and widget_id = ? and contact_id = ?
                          and status in ('open', 'handed_off', 'in_progress')
                          and last_message_at > now() - interval '24 hours'
                        order by last_message_at desc limit 1""")
                .params(orgId, widgetId, contactId).query(UUID.class).optional();
    }

    public Optional<ConversationDto> find(UUID orgId, UUID id) {
        return jdbc.sql("select * from conversations where org_id = ? and id = ?").params(orgId, id)
                .query(ConversationStore::mapConversation).optional();
    }

    public Optional<ConversationDto> lock(UUID orgId, UUID id) {
        return jdbc.sql("select * from conversations where org_id = ? and id = ? for update").params(orgId, id)
                .query(ConversationStore::mapConversation).optional();
    }

    public int handoffCount(UUID id) {
        return jdbc.sql("select handoff_count from conversations where id = ?").param(id).query(Integer.class).single();
    }

    public long count(UUID orgId, ConversationFilter filter) {
        List<Object> params = new ArrayList<>();
        return jdbc.sql("select count(*) from " + LIST_FROM + where(orgId, filter, params)).params(params)
                .query(Long.class).single();
    }

    public List<ConversationDto> list(UUID orgId, ConversationFilter filter, int limit, int offset) {
        List<Object> params = new ArrayList<>();
        String sql = "select c.*, ct.name as contact_name from " + LIST_FROM + where(orgId, filter, params)
                + " order by c.last_message_at desc limit ? offset ?";
        params.add(limit);
        params.add(offset);
        return jdbc.sql(sql).params(params).query(ConversationStore::mapConversation).list();
    }

    private static String where(UUID orgId, ConversationFilter f, List<Object> params) {
        StringBuilder sql = new StringBuilder(" where c.org_id = ?");
        params.add(orgId);
        if (f.status() != null && !f.status().isBlank() && !"all".equals(f.status())) {
            sql.append(" and c.status = ?");
            params.add(f.status());
        }
        if (f.channel() != null && !f.channel().isBlank() && !"all".equals(f.channel())) {
            sql.append(" and c.channel = ?");
            params.add(f.channel());
        }
        if (f.assignedUserId() != null) {
            sql.append(" and c.assigned_user_id = ?");
            params.add(f.assignedUserId());
        }
        if (f.activeWithinDays() != null) {
            sql.append(" and c.last_message_at >= now() - make_interval(days => ?)");
            params.add(f.activeWithinDays());
        }
        if (f.query() != null && !f.query().isBlank()) {
            sql.append(" and (c.subject ilike ? or ct.name ilike ? or ct.email ilike ?"
                    + " or exists (select 1 from messages m where m.conversation_id = c.id and m.content ilike ?))");
            String like = Db.likePattern(f.query().trim());
            params.add(like);
            params.add(like);
            params.add(like);
            params.add(like);
        }
        return sql.toString();
    }

    public void touch(UUID id, String subjectIfMissing) {
        jdbc.sql("""
                        update conversations set last_message_at = now(), message_count = message_count + 1,
                          subject = coalesce(subject, ?)
                        where id = ?""")
                .params(subjectIfMissing, id).update();
    }

    public void setStatus(UUID id, String status, UUID assignedUserId) {
        jdbc.sql("update conversations set status = ?, assigned_user_id = coalesce(?, assigned_user_id) where id = ?")
                .params(status, assignedUserId, id).update();
    }

    public void markHandedOff(UUID id) {
        jdbc.sql("update conversations set status = 'handed_off', handoff_count = handoff_count + 1 where id = ?")
                .param(id).update();
    }

    public void resolve(UUID id, String resolution) {
        jdbc.sql("update conversations set status = 'resolved', resolution = ?, ended_at = now() where id = ?")
                .params(resolution, id).update();
    }

    public void setIntent(UUID id, String intent, String sentiment) {
        jdbc.sql("update conversations set intent = coalesce(?, intent), sentiment = coalesce(?, sentiment) where id = ?")
                .params(intent, sentiment, id).update();
    }

    // ---------------------------------------------------------------- messages

    public MessageDto insertMessage(NewMessage m) {
        jdbc.sql("""
                        insert into messages (id, org_id, conversation_id, role, content, citations, tool_calls, model,
                                              input_tokens, output_tokens, latency_ms, client_message_id, author_user_id)
                        values (?, ?, ?, ?, ?, ?::jsonb, ?::jsonb, ?, ?, ?, ?, ?, ?)""")
                .params(m.id(), m.orgId(), m.conversationId(), m.role(), m.content(), Db.json(m.citations()),
                        Db.json(m.toolCalls()), m.model(), m.inputTokens(), m.outputTokens(), m.latencyMs(),
                        m.clientMessageId(), m.authorUserId())
                .update();
        return message(m.id()).orElseThrow();
    }

    public Optional<MessageDto> message(UUID id) {
        return jdbc.sql("select * from messages where id = ?").param(id).query(ConversationStore::mapMessage).optional();
    }

    public Optional<MessageDto> messageByClientId(UUID conversationId, String clientMessageId) {
        return jdbc.sql("select * from messages where conversation_id = ? and client_message_id = ?")
                .params(conversationId, clientMessageId).query(ConversationStore::mapMessage).optional();
    }

    /** The first assistant/human reply after a given user message, for idempotent retries. */
    public Optional<MessageDto> replyAfter(UUID conversationId, UUID userMessageId) {
        return jdbc.sql("""
                        select * from messages where conversation_id = ? and role in ('assistant', 'human')
                          and created_at >= (select created_at from messages where id = ?)
                          and id <> ?
                        order by created_at limit 1""")
                .params(conversationId, userMessageId, userMessageId).query(ConversationStore::mapMessage).optional();
    }

    public List<MessageDto> messages(UUID conversationId) {
        return jdbc.sql("select * from messages where conversation_id = ? order by created_at, id")
                .param(conversationId).query(ConversationStore::mapMessage).list();
    }

    /** Most recent {@code limit} messages in chronological order (model context window). */
    public List<MessageDto> recentMessages(UUID conversationId, int limit) {
        List<MessageDto> desc = jdbc.sql("select * from messages where conversation_id = ? order by created_at desc, id desc limit ?")
                .params(conversationId, limit).query(ConversationStore::mapMessage).list();
        List<MessageDto> asc = new ArrayList<>(desc);
        java.util.Collections.reverse(asc);
        return asc;
    }

    // ---------------------------------------------------------------- handoffs

    public UUID insertHandoff(UUID orgId, UUID conversationId, String reason, String summary) {
        UUID id = UUID.randomUUID();
        jdbc.sql("insert into handoffs (id, org_id, conversation_id, reason, summary) values (?, ?, ?, ?, ?)")
                .params(id, orgId, conversationId, reason, summary).update();
        return id;
    }

    public void acceptHandoffs(UUID conversationId, UUID userId) {
        jdbc.sql("""
                        update handoffs set status = 'accepted', assigned_user_id = ?, accepted_at = now()
                        where conversation_id = ? and status = 'pending'""")
                .params(userId, conversationId).update();
    }

    public void resolveHandoffs(UUID conversationId) {
        jdbc.sql("""
                        update handoffs set status = 'resolved', resolved_at = now()
                        where conversation_id = ? and status in ('pending', 'accepted')""")
                .param(conversationId).update();
    }

    public List<HandoffDto> handoffs(UUID orgId, String status) {
        String sql = "select * from handoffs where org_id = ?" + (status == null || status.isBlank() ? "" : " and status = ?")
                + " order by created_at desc limit 200";
        var spec = jdbc.sql(sql).param(orgId);
        if (status != null && !status.isBlank()) {
            spec = spec.param(status);
        }
        return spec.query((rs, i) -> new HandoffDto(Db.uuid(rs, "id"), Db.uuid(rs, "conversation_id"),
                rs.getString("reason"), rs.getString("status"), Db.uuid(rs, "assigned_user_id"),
                rs.getString("summary"), Db.instant(rs, "created_at"))).list();
    }

    // ---------------------------------------------------------------- stats

    public record Totals(long total, long open, long handedOff, long resolved, long resolvedByAi,
                         long resolvedByHuman) {
    }

    public Totals totals(UUID orgId, int days) {
        return jdbc.sql("""
                        select count(*) as total,
                               count(*) filter (where status in ('open', 'in_progress', 'handed_off')) as open,
                               count(*) filter (where handoff_count > 0) as handed_off,
                               count(*) filter (where status in ('resolved', 'closed')) as resolved,
                               count(*) filter (where resolution = 'ai') as resolved_ai,
                               count(*) filter (where resolution = 'human') as resolved_human
                        from conversations where org_id = ? and started_at >= now() - make_interval(days => ?)""")
                .params(orgId, days)
                .query((rs, i) -> new Totals(rs.getLong("total"), rs.getLong("open"), rs.getLong("handed_off"),
                        rs.getLong("resolved"), rs.getLong("resolved_ai"), rs.getLong("resolved_human")))
                .single();
    }

    public Double avgResponseMs(UUID orgId, int days) {
        return jdbc.sql("""
                        select avg(latency_ms)::float8 from messages
                        where org_id = ? and role = 'assistant' and latency_ms is not null
                          and created_at >= now() - make_interval(days => ?)""")
                .params(orgId, days).query(Double.class).optional().orElse(null);
    }

    public List<DailyConversations> daily(UUID orgId, int days) {
        return jdbc.sql("""
                        select d::date as day,
                               count(c.id) as conversations,
                               count(c.id) filter (where c.handoff_count > 0) as handoffs,
                               count(c.id) filter (where c.resolution = 'ai') as resolved_ai
                        from generate_series(current_date - (? - 1), current_date, interval '1 day') d
                        left join conversations c on c.org_id = ? and c.started_at::date = d::date
                        group by d order by d""")
                .params(days, orgId)
                .query((rs, i) -> new DailyConversations(rs.getObject("day", LocalDate.class),
                        rs.getLong("conversations"), rs.getLong("handoffs"), rs.getLong("resolved_ai")))
                .list();
    }

    /** Counts grouped by a fixed column name (intent or channel), most frequent first. */
    public List<NamedCount> grouped(UUID orgId, int days, String column, int limit) {
        if (!column.equals("intent") && !column.equals("channel")) {
            throw new IllegalArgumentException(column);
        }
        return jdbc.sql("select " + column + " as name, count(*) as n from conversations"
                        + " where org_id = ? and started_at >= now() - make_interval(days => ?)"
                        + " and " + column + " is not null and " + column + " <> ''"
                        + " group by " + column + " order by n desc limit ?")
                .params(orgId, days, limit)
                .query((rs, i) -> new NamedCount(rs.getString("name"), rs.getLong("n")))
                .list();
    }

    // ---------------------------------------------------------------- mapping

    static ConversationDto mapConversation(ResultSet rs, int row) throws SQLException {
        String contactName = hasColumn(rs, "contact_name") ? rs.getString("contact_name") : null;
        return new ConversationDto(Db.uuid(rs, "id"), Db.uuid(rs, "org_id"), Db.uuid(rs, "agent_id"),
                Db.uuid(rs, "widget_id"), Db.uuid(rs, "contact_id"), rs.getString("channel"), rs.getString("status"),
                rs.getString("resolution"), Db.uuid(rs, "assigned_user_id"), rs.getString("subject"),
                rs.getString("sentiment"), rs.getString("intent"), rs.getInt("message_count"),
                Db.instant(rs, "started_at"), Db.instant(rs, "last_message_at"), Db.instant(rs, "ended_at"),
                contactName);
    }

    private static boolean hasColumn(ResultSet rs, String column) throws SQLException {
        var meta = rs.getMetaData();
        for (int i = 1; i <= meta.getColumnCount(); i++) {
            if (column.equalsIgnoreCase(meta.getColumnLabel(i))) {
                return true;
            }
        }
        return false;
    }

    @SuppressWarnings("unchecked")
    static MessageDto mapMessage(ResultSet rs, int row) throws SQLException {
        List<Map<String, Object>> citations = (List<Map<String, Object>>) (List<?>) com.resolvex.common.json.Json.MAPPER
                .readValue(rs.getString("citations"), List.class);
        return new MessageDto(Db.uuid(rs, "id"), rs.getString("role"), rs.getString("content"), citations,
                Db.instant(rs, "created_at"));
    }
}

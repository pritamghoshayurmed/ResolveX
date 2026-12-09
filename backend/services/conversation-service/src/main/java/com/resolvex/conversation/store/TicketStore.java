package com.resolvex.conversation.store;

import com.resolvex.common.json.Db;
import com.resolvex.conversation.api.Dtos.DailyTickets;
import com.resolvex.conversation.api.Dtos.TicketDto;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class TicketStore {

    private static final String SELECT = """
            select t.*, cv.channel as channel, ct.name as contact_name, ct.email as contact_email,
                   ct.phone as contact_phone
            from tickets t
            left join conversations cv on cv.id = t.conversation_id
            left join contacts ct on ct.id = t.contact_id""";

    private final JdbcClient jdbc;

    public TicketStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(UUID id, UUID orgId, UUID conversationId, UUID contactId, String subject, String description,
                       String priority, UUID assignee, String createdBy, List<String> tags) {
        jdbc.sql("""
                        insert into tickets (id, org_id, conversation_id, contact_id, subject, description, priority,
                                             assignee_user_id, created_by, tags)
                        values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb)""")
                .params(id, orgId, conversationId, contactId, subject, description == null ? "" : description,
                        priority, assignee, createdBy, Db.json(tags == null ? List.of() : tags))
                .update();
    }

    public Optional<TicketDto> find(UUID orgId, UUID id) {
        return jdbc.sql(SELECT + " where t.org_id = ? and t.id = ?").params(orgId, id)
                .query(TicketStore::map).optional();
    }

    public long count(UUID orgId, String status, String priority, String query) {
        List<Object> params = new ArrayList<>();
        return jdbc.sql("select count(*) from (" + SELECT + where(orgId, status, priority, query, params) + ") x")
                .params(params).query(Long.class).single();
    }

    public List<TicketDto> list(UUID orgId, String status, String priority, String query, int limit, int offset) {
        List<Object> params = new ArrayList<>();
        String sql = SELECT + where(orgId, status, priority, query, params)
                + " order by t.created_at desc limit ? offset ?";
        params.add(limit);
        params.add(offset);
        return jdbc.sql(sql).params(params).query(TicketStore::map).list();
    }

    private static String where(UUID orgId, String status, String priority, String query, List<Object> params) {
        StringBuilder sql = new StringBuilder(" where t.org_id = ?");
        params.add(orgId);
        if (status != null && !status.isBlank() && !"all".equals(status)) {
            sql.append(" and t.status = ?");
            params.add(status);
        }
        if (priority != null && !priority.isBlank() && !"all".equals(priority)) {
            sql.append(" and t.priority = ?");
            params.add(priority);
        }
        if (query != null && !query.isBlank()) {
            String q = query.trim();
            String like = Db.likePattern(q);
            sql.append(" and (t.subject ilike ? or t.description ilike ? or ct.name ilike ? or ct.email ilike ?"
                    + " or ct.phone ilike ?");
            for (int i = 0; i < 5; i++) {
                params.add(like);
            }
            String digits = q.startsWith("#") ? q.substring(1) : q;
            if (digits.matches("\\d{1,18}")) {
                sql.append(" or t.number = ?");
                params.add(Long.parseLong(digits));
            }
            sql.append(")");
        }
        return sql.toString();
    }

    public Map<String, Long> countBy(UUID orgId, String column) {
        if (!column.equals("status") && !column.equals("priority")) {
            throw new IllegalArgumentException(column);
        }
        Map<String, Long> counts = new LinkedHashMap<>();
        jdbc.sql("select " + column + " as k, count(*) as n from tickets where org_id = ? group by " + column)
                .param(orgId)
                .query(rs -> {
                    counts.put(rs.getString("k"), rs.getLong("n"));
                });
        return counts;
    }

    /** Created per day, and resolved/closed per day of their last update (the closest record of resolution). */
    public List<DailyTickets> daily(UUID orgId, int days) {
        return jdbc.sql("""
                        select d::date as day,
                               (select count(*) from tickets t where t.org_id = ? and t.created_at::date = d::date)
                                 as created,
                               (select count(*) from tickets t where t.org_id = ? and t.status in ('resolved', 'closed')
                                  and t.updated_at::date = d::date) as resolved
                        from generate_series(current_date - (? - 1), current_date, interval '1 day') d
                        order by d""")
                .params(orgId, orgId, days)
                .query((rs, i) -> new DailyTickets(rs.getObject("day", LocalDate.class), rs.getLong("created"),
                        rs.getLong("resolved")))
                .list();
    }

    public void update(UUID orgId, UUID id, String subject, String description, String priority, String status,
                       UUID assignee, List<String> tags) {
        jdbc.sql("""
                        update tickets set subject = coalesce(?, subject), description = coalesce(?, description),
                          priority = coalesce(?, priority), status = coalesce(?, status),
                          assignee_user_id = coalesce(?, assignee_user_id), tags = coalesce(?::jsonb, tags),
                          updated_at = now()
                        where org_id = ? and id = ?""")
                .params(subject, description, priority, status, assignee, tags == null ? null : Db.json(tags), orgId, id)
                .update();
    }

    static TicketDto map(ResultSet rs, int row) throws SQLException {
        return new TicketDto(Db.uuid(rs, "id"), rs.getLong("number"), Db.uuid(rs, "conversation_id"),
                Db.uuid(rs, "contact_id"), rs.getString("subject"), rs.getString("description"),
                rs.getString("priority"), rs.getString("status"), Db.uuid(rs, "assignee_user_id"),
                rs.getString("created_by"), Db.jsonList(rs, "tags"), Db.instant(rs, "created_at"),
                Db.instant(rs, "updated_at"), rs.getString("channel"), rs.getString("contact_name"),
                rs.getString("contact_email"), rs.getString("contact_phone"));
    }
}

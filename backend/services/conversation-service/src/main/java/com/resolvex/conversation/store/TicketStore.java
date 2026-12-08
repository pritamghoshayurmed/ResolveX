package com.resolvex.conversation.store;

import com.resolvex.common.json.Db;
import com.resolvex.conversation.api.Dtos.TicketDto;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class TicketStore {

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
        return jdbc.sql("select * from tickets where org_id = ? and id = ?").params(orgId, id)
                .query(TicketStore::map).optional();
    }

    public long count(UUID orgId, String status, String priority) {
        List<Object> params = new ArrayList<>();
        return jdbc.sql("select count(*) from tickets" + where(orgId, status, priority, params)).params(params)
                .query(Long.class).single();
    }

    public List<TicketDto> list(UUID orgId, String status, String priority, int limit, int offset) {
        List<Object> params = new ArrayList<>();
        String sql = "select * from tickets" + where(orgId, status, priority, params) + " order by created_at desc limit ? offset ?";
        params.add(limit);
        params.add(offset);
        return jdbc.sql(sql).params(params).query(TicketStore::map).list();
    }

    private static String where(UUID orgId, String status, String priority, List<Object> params) {
        StringBuilder sql = new StringBuilder(" where org_id = ?");
        params.add(orgId);
        if (status != null && !status.isBlank() && !"all".equals(status)) {
            sql.append(" and status = ?");
            params.add(status);
        }
        if (priority != null && !priority.isBlank() && !"all".equals(priority)) {
            sql.append(" and priority = ?");
            params.add(priority);
        }
        return sql.toString();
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
                Db.instant(rs, "updated_at"));
    }
}

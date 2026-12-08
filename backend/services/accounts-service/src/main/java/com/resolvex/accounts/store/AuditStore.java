package com.resolvex.accounts.store;

import com.resolvex.accounts.api.Dtos.AuditLogDto;
import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.json.Db;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class AuditStore {

    private final JdbcClient jdbc;

    public AuditStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Idempotent on the event id, so redelivered audit events are harmless. */
    public void insert(UUID eventId, AuditEvent event, String source, Instant occurredAt) {
        jdbc.sql("""
                        insert into audit_logs (id, org_id, actor_user_id, actor_name, actor_email, action,
                                                target_type, target_id, details, source, created_at)
                        values (?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, ?)
                        on conflict (id) do nothing""")
                .params(eventId, event.orgId(), event.actorUserId(), event.actorName(), event.actorEmail(),
                        event.action(), event.targetType(), event.targetId(), Db.json(event.details()), source,
                        Db.ts(occurredAt))
                .update();
    }

    public long count(UUID orgId) {
        return jdbc.sql("select count(*) from audit_logs where org_id = ?").param(orgId).query(Long.class).single();
    }

    public List<AuditLogDto> page(UUID orgId, int limit, int offset) {
        return jdbc.sql("select * from audit_logs where org_id = ? order by created_at desc limit ? offset ?")
                .params(orgId, limit, offset)
                .query((rs, i) -> new AuditLogDto(Db.uuid(rs, "id"), rs.getString("action"), rs.getString("actor_name"),
                        rs.getString("actor_email"), rs.getString("target_type"), rs.getString("target_id"),
                        Db.jsonMap(rs, "details"), Db.instant(rs, "created_at")))
                .list();
    }
}

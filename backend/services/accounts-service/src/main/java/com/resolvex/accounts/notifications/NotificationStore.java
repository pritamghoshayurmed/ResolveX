package com.resolvex.accounts.notifications;

import com.resolvex.accounts.api.Dtos.NotificationDto;
import com.resolvex.common.json.Db;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class NotificationStore {

    private final JdbcClient jdbc;

    public NotificationStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** The id is the source event's id, so a redelivered event does not notify twice. */
    public void insert(UUID id, UUID orgId, String type, String category, String title, String detail, String link,
                       Instant createdAt) {
        jdbc.sql("""
                        insert into notifications (id, org_id, type, category, title, detail, link, created_at)
                        values (?, ?, ?, ?, ?, ?, ?, ?)
                        on conflict (id) do nothing""")
                .params(id, orgId, type, category, title, detail == null ? "" : detail, link, Db.ts(createdAt))
                .update();
    }

    public List<NotificationDto> recent(UUID orgId, UUID userId, int limit) {
        return jdbc.sql("""
                        select n.*, (r.last_read_at is not null and n.created_at <= r.last_read_at) as is_read
                        from notifications n
                        left join notification_reads r on r.org_id = n.org_id and r.user_id = ?
                        where n.org_id = ?
                        order by n.created_at desc limit ?""")
                .params(userId, orgId, limit)
                .query((rs, i) -> new NotificationDto(Db.uuid(rs, "id"), rs.getString("type"),
                        rs.getString("category"), rs.getString("title"), rs.getString("detail"), rs.getString("link"),
                        Db.instant(rs, "created_at"), rs.getBoolean("is_read")))
                .list();
    }

    public long unreadCount(UUID orgId, UUID userId) {
        return jdbc.sql("""
                        select count(*) from notifications n
                        where n.org_id = ? and n.created_at > coalesce(
                          (select last_read_at from notification_reads where org_id = ? and user_id = ?),
                          '-infinity'::timestamptz)""")
                .params(orgId, orgId, userId).query(Long.class).single();
    }

    public void markAllRead(UUID orgId, UUID userId) {
        jdbc.sql("""
                        insert into notification_reads (org_id, user_id, last_read_at) values (?, ?, now())
                        on conflict (org_id, user_id) do update set last_read_at = excluded.last_read_at""")
                .params(orgId, userId).update();
    }

    public int purgeOld() {
        return jdbc.sql("delete from notifications where created_at < now() - interval '90 days'").update();
    }
}

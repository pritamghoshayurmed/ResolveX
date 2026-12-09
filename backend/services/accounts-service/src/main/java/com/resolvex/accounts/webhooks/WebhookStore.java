package com.resolvex.accounts.webhooks;

import com.resolvex.accounts.api.Dtos.WebhookDto;
import com.resolvex.common.json.Db;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class WebhookStore {

    public record Endpoint(UUID id, UUID orgId, String url, String secret, String status, List<String> events) {
    }

    public record Delivery(UUID id, UUID orgId, UUID endpointId, UUID eventId, String eventType, String body,
                           int attempts) {
    }

    private final JdbcClient jdbc;

    public WebhookStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // ---------------------------------------------------------------- endpoints

    public void insert(UUID id, UUID orgId, String url, String description, List<String> events, String secret,
                       UUID createdBy) {
        jdbc.sql("""
                        insert into webhook_endpoints (id, org_id, url, description, events, secret, created_by)
                        values (?, ?, ?, ?, ?::jsonb, ?, ?)""")
                .params(id, orgId, url, description == null ? "" : description, Db.json(events), secret, createdBy)
                .update();
    }

    public List<WebhookDto> list(UUID orgId) {
        return jdbc.sql("select * from webhook_endpoints where org_id = ? order by created_at").param(orgId)
                .query(WebhookStore::map).list();
    }

    public Optional<WebhookDto> find(UUID orgId, UUID id) {
        return jdbc.sql("select * from webhook_endpoints where org_id = ? and id = ?").params(orgId, id)
                .query(WebhookStore::map).optional();
    }

    public Optional<Endpoint> endpoint(UUID id) {
        return jdbc.sql("select * from webhook_endpoints where id = ?").param(id)
                .query(WebhookStore::mapEndpoint).optional();
    }

    public List<Endpoint> activeEndpoints(UUID orgId) {
        return jdbc.sql("select * from webhook_endpoints where org_id = ? and status = 'active'").param(orgId)
                .query(WebhookStore::mapEndpoint).list();
    }

    public void update(UUID orgId, UUID id, String url, String description, List<String> events, String status) {
        jdbc.sql("""
                        update webhook_endpoints set url = coalesce(?, url), description = coalesce(?, description),
                          events = coalesce(?::jsonb, events), status = coalesce(?, status),
                          failure_streak = case when ? = 'active' then 0 else failure_streak end
                        where org_id = ? and id = ?""")
                .params(url, description, events == null ? null : Db.json(events), status, status, orgId, id)
                .update();
    }

    public void rollSecret(UUID orgId, UUID id, String secret) {
        jdbc.sql("update webhook_endpoints set secret = ? where org_id = ? and id = ?").params(secret, orgId, id)
                .update();
    }

    public void delete(UUID orgId, UUID id) {
        jdbc.sql("delete from webhook_endpoints where org_id = ? and id = ?").params(orgId, id).update();
    }

    public void recordResult(UUID id, Integer statusCode, String error, boolean ok) {
        jdbc.sql("""
                        update webhook_endpoints set last_delivery_at = now(), last_status_code = ?, last_error = ?,
                          failure_streak = case when ? then 0 else failure_streak + 1 end
                        where id = ?""")
                .params(statusCode, error, ok, id)
                .update();
    }

    // ---------------------------------------------------------------- deliveries

    /** Idempotent per (endpoint, event), so a redelivered Kafka event is not sent twice. */
    public void enqueue(UUID orgId, UUID endpointId, UUID eventId, String eventType, String body) {
        jdbc.sql("""
                        insert into webhook_deliveries (id, org_id, endpoint_id, event_id, event_type, body)
                        values (?, ?, ?, ?, ?, ?)
                        on conflict (endpoint_id, event_id) do nothing""")
                .params(UUID.randomUUID(), orgId, endpointId, eventId, eventType, body)
                .update();
    }

    /**
     * Claims due deliveries by pushing their next attempt into the future (a lease), so replicas never send
     * the same delivery concurrently and no transaction stays open during the HTTP call.
     */
    public List<Delivery> claimDue(int limit) {
        return jdbc.sql("""
                        update webhook_deliveries d
                        set next_attempt_at = now() + interval '2 minutes', attempts = d.attempts + 1
                        where d.id in (select id from webhook_deliveries
                                       where status = 'pending' and next_attempt_at <= now()
                                       order by next_attempt_at limit ? for update skip locked)
                        returning d.id, d.org_id, d.endpoint_id, d.event_id, d.event_type, d.body, d.attempts""")
                .param(limit)
                .query((rs, i) -> new Delivery(Db.uuid(rs, "id"), Db.uuid(rs, "org_id"), Db.uuid(rs, "endpoint_id"),
                        Db.uuid(rs, "event_id"), rs.getString("event_type"), rs.getString("body"),
                        rs.getInt("attempts")))
                .list();
    }

    public void succeeded(UUID id, int statusCode) {
        jdbc.sql("""
                        update webhook_deliveries set status = 'succeeded', delivered_at = now(),
                          last_status_code = ?, last_error = null
                        where id = ?""")
                .params(statusCode, id).update();
    }

    public void retryAt(UUID id, Instant next, Integer statusCode, String error) {
        jdbc.sql("""
                        update webhook_deliveries set next_attempt_at = ?, last_status_code = ?, last_error = ?
                        where id = ?""")
                .params(Db.ts(next), statusCode, error, id).update();
    }

    public void failed(UUID id, Integer statusCode, String error) {
        jdbc.sql("""
                        update webhook_deliveries set status = 'failed', last_status_code = ?, last_error = ?
                        where id = ?""")
                .params(statusCode, error, id).update();
    }

    public int purgeOld() {
        return jdbc.sql("delete from webhook_deliveries where created_at < now() - interval '30 days'").update();
    }

    // ---------------------------------------------------------------- mapping

    static WebhookDto map(ResultSet rs, int row) throws SQLException {
        return new WebhookDto(Db.uuid(rs, "id"), rs.getString("url"), rs.getString("description"),
                Db.jsonList(rs, "events"), rs.getString("status"), Db.instant(rs, "created_at"),
                Db.instant(rs, "last_delivery_at"), Db.intOrNull(rs, "last_status_code"), rs.getString("last_error"),
                rs.getInt("failure_streak"));
    }

    static Endpoint mapEndpoint(ResultSet rs, int row) throws SQLException {
        return new Endpoint(Db.uuid(rs, "id"), Db.uuid(rs, "org_id"), rs.getString("url"), rs.getString("secret"),
                rs.getString("status"), Db.jsonList(rs, "events"));
    }
}

package com.resolvex.common.events;

import com.resolvex.common.json.Json;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Transactional outbox writer. Events are inserted in the caller's database transaction and shipped to
 * Kafka by {@link OutboxRelay}, so a state change and its event are committed atomically.
 */
public class EventPublisher {

    private final JdbcTemplate jdbc;
    private final String source;

    public EventPublisher(JdbcTemplate jdbc, String source) {
        this.jdbc = jdbc;
        this.source = source;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public UUID publish(String topic, String type, UUID orgId, Object key, Object payload) {
        Map<String, Object> body = Json.toMap(payload);
        EventEnvelope envelope = new EventEnvelope(UUID.randomUUID(), type, orgId, source, Instant.now(), body);
        jdbc.update("insert into outbox_events (event_id, topic, event_key, payload) values (?, ?, ?, ?)",
                envelope.id(), topic, key == null ? null : key.toString(), Json.write(envelope));
        return envelope.id();
    }

    /** Records an audit entry; accounts-service persists these for the audit log screen. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void audit(AuditEvent event) {
        publish(Topics.AUDIT, EventTypes.AUDIT_RECORDED, event.orgId(), event.orgId(), event);
    }

    /** Records metered usage; analytics-service aggregates it. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void usage(UUID orgId, String metric, double quantity, Map<String, Object> dimensions) {
        publish(Topics.USAGE, EventTypes.USAGE_RECORDED, orgId, orgId,
                new UsageEvent(metric, quantity, dimensions == null ? Map.of() : dimensions));
    }

    public record UsageEvent(String metric, double quantity, Map<String, Object> dimensions) {
    }
}

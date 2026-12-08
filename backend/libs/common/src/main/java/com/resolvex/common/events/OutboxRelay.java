package com.resolvex.common.events;

import java.util.List;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Polls {@code outbox_events} and ships rows to Kafka in insertion order. {@code FOR UPDATE SKIP LOCKED}
 * lets several replicas of a service relay concurrently without double-sending; consumers are still
 * idempotent because a crash between send and mark can re-send.
 */
public class OutboxRelay {

    private static final Logger log = LoggerFactory.getLogger(OutboxRelay.class);
    private static final int BATCH = 200;
    private static final int MAX_ATTEMPTS = 25;

    private final JdbcTemplate jdbc;
    private final KafkaTemplate<String, String> kafka;
    private final TransactionTemplate tx;

    public OutboxRelay(JdbcTemplate jdbc, KafkaTemplate<String, String> kafka, TransactionTemplate tx) {
        this.jdbc = jdbc;
        this.kafka = kafka;
        this.tx = tx;
    }

    record Row(long id, String topic, String key, String payload) {
    }

    @Scheduled(fixedDelayString = "${resolvex.outbox.poll-interval-ms:250}")
    public void relay() {
        try {
            Integer sent;
            do {
                sent = tx.execute(status -> relayBatch());
            } while (sent != null && sent == BATCH);
        } catch (Exception e) {
            log.warn("Outbox relay iteration failed: {}", e.getMessage());
        }
    }

    private int relayBatch() {
        List<Row> rows = jdbc.query("""
                        select id, topic, event_key, payload from outbox_events
                        where published_at is null and attempts < ?
                        order by id limit ? for update skip locked""",
                (rs, i) -> new Row(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4)),
                MAX_ATTEMPTS, BATCH);
        int sent = 0;
        for (Row row : rows) {
            try {
                kafka.send(row.topic(), row.key(), row.payload()).get(10, TimeUnit.SECONDS);
                jdbc.update("update outbox_events set published_at = now(), attempts = attempts + 1 where id = ?", row.id());
                sent++;
            } catch (Exception e) {
                if (e instanceof InterruptedException) {
                    Thread.currentThread().interrupt();
                }
                String message = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                jdbc.update("update outbox_events set attempts = attempts + 1, last_error = ? where id = ?",
                        message.length() > 500 ? message.substring(0, 500) : message, row.id());
                log.warn("Failed to relay outbox event {} to {}: {}", row.id(), row.topic(), message);
                // Stop the batch so ordering per service is preserved; retry on the next tick.
                break;
            }
        }
        return rows.size() == BATCH && sent == BATCH ? BATCH : sent;
    }

    @Scheduled(cron = "${resolvex.outbox.cleanup-cron:0 17 3 * * *}")
    public void cleanup() {
        int removed = jdbc.update("delete from outbox_events where published_at < now() - interval '7 days'");
        int processed = jdbc.update("delete from processed_events where processed_at < now() - interval '14 days'");
        if (removed + processed > 0) {
            log.info("Outbox cleanup removed {} published events and {} processed markers", removed, processed);
        }
    }
}

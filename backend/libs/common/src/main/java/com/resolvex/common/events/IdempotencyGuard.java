package com.resolvex.common.events;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * At-least-once delivery means duplicates. Call {@link #firstTime} inside the consumer's transaction: the
 * marker commits with the side effects, or rolls back with them so the retry is processed again.
 */
public class IdempotencyGuard {

    private final JdbcTemplate jdbc;

    public IdempotencyGuard(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public boolean firstTime(UUID eventId, String consumer) {
        return jdbc.update("insert into processed_events (event_id, consumer) values (?, ?) on conflict do nothing",
                eventId, consumer) == 1;
    }
}

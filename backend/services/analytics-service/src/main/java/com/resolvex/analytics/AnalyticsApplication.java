package com.resolvex.analytics;

import com.resolvex.common.events.EventEnvelope;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import com.resolvex.common.json.Db;
import com.resolvex.common.security.CurrentUser;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Usage metering and operational analytics. Consumes metered usage plus conversation and call lifecycle
 * events; every event is stored once (idempotent on its id) and folded into a daily rollup atomically.
 */
@SpringBootApplication
public class AnalyticsApplication {

    public static void main(String[] args) {
        SpringApplication.run(AnalyticsApplication.class, args);
    }

    public record UsageMetric(String metric, double total, long events) {
    }

    public record UsageSummary(Instant fromDate, Instant toDate, List<UsageMetric> metrics) {
    }

    public record DailyPoint(LocalDate day, double total, long events) {
    }

    public record DailySeries(String metric, List<DailyPoint> points) {
    }

    @Component
    static class MeteringConsumer {

        private final JdbcClient jdbc;

        MeteringConsumer(JdbcClient jdbc) {
            this.jdbc = jdbc;
        }

        @KafkaListener(topics = {Topics.USAGE, Topics.CONVERSATIONS, Topics.CALLS}, groupId = "analytics-service.metering")
        @Transactional
        public void onEvent(String message) {
            EventEnvelope e = EventEnvelope.parse(message);
            if (e.orgId() == null) {
                return;
            }
            switch (e.type()) {
                case EventTypes.USAGE_RECORDED -> record(e, String.valueOf(e.payload().get("metric")),
                        ((Number) e.payload().getOrDefault("quantity", 1)).doubleValue(),
                        castMap(e.payload().get("dimensions")));
                case EventTypes.CONVERSATION_STARTED -> record(e, "conversations", 1,
                        Map.of("channel", String.valueOf(e.payload().get("channel"))));
                case EventTypes.HANDOFF_CREATED -> record(e, "handoffs", 1,
                        Map.of("reason", String.valueOf(e.payload().get("reason"))));
                case EventTypes.CONVERSATION_UPDATED -> {
                    if ("resolved".equals(e.payload().get("status"))) {
                        record(e, "conversations_resolved", 1, Map.of());
                    }
                }
                case EventTypes.TICKET_CREATED -> record(e, "tickets", 1,
                        Map.of("created_by", String.valueOf(e.payload().get("created_by"))));
                case EventTypes.CALL_ENDED -> record(e, "calls", 1,
                        Map.of("status", String.valueOf(e.payload().get("status")),
                                "direction", String.valueOf(e.payload().get("direction"))));
                default -> {
                }
            }
        }

        private void record(EventEnvelope e, String metric, double quantity, Map<String, Object> dimensions) {
            int inserted = jdbc.sql("""
                            insert into usage_events (event_id, org_id, metric, quantity, dimensions, source, occurred_at)
                            values (?, ?, ?, ?, ?::jsonb, ?, ?) on conflict (event_id) do nothing""")
                    .params(e.id(), e.orgId(), metric, quantity, Db.json(dimensions), e.source(), Db.ts(e.occurredAt()))
                    .update();
            if (inserted == 1) {
                jdbc.sql("""
                                insert into usage_daily (org_id, day, metric, total, events) values (?, ?, ?, ?, 1)
                                on conflict (org_id, day, metric)
                                do update set total = usage_daily.total + excluded.total, events = usage_daily.events + 1""")
                        .params(e.orgId(), e.occurredAt().atOffset(ZoneOffset.UTC).toLocalDate(), metric, quantity)
                        .update();
            }
        }

        @SuppressWarnings("unchecked")
        private static Map<String, Object> castMap(Object value) {
            return value instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of();
        }
    }

    @RestController
    static class UsageController {

        private final JdbcClient jdbc;

        UsageController(JdbcClient jdbc) {
            this.jdbc = jdbc;
        }

        /** Totals per metric over the last {@code days} days (UTC, including today). */
        @GetMapping("/v1/usage")
        @PreAuthorize("@perm.has('analytics:read')")
        public UsageSummary usage(@RequestParam(defaultValue = "30") int days) {
            UUID orgId = CurrentUser.get().orgId();
            int d = Math.clamp(days, 1, 366);
            LocalDate from = LocalDate.now(ZoneOffset.UTC).minusDays(d - 1L);
            List<UsageMetric> metrics = jdbc.sql("""
                            select metric, sum(total) as total, sum(events) as events from usage_daily
                            where org_id = ? and day >= ? group by metric order by metric""")
                    .params(orgId, from)
                    .query((rs, i) -> new UsageMetric(rs.getString("metric"), rs.getDouble("total"), rs.getLong("events")))
                    .list();
            return new UsageSummary(from.atStartOfDay().toInstant(ZoneOffset.UTC), Instant.now().truncatedTo(ChronoUnit.SECONDS),
                    metrics);
        }

        /** Daily series for one metric, with zero-filled gaps, for dashboard charts. */
        @GetMapping("/v1/analytics/daily")
        @PreAuthorize("@perm.has('analytics:read')")
        public DailySeries daily(@RequestParam String metric, @RequestParam(defaultValue = "30") int days) {
            UUID orgId = CurrentUser.get().orgId();
            int d = Math.clamp(days, 1, 366);
            LocalDate from = LocalDate.now(ZoneOffset.UTC).minusDays(d - 1L);
            List<DailyPoint> points = jdbc.sql("""
                            select g.day::date as day, coalesce(u.total, 0) as total, coalesce(u.events, 0) as events
                            from generate_series(?::date, current_date, interval '1 day') as g(day)
                            left join usage_daily u on u.day = g.day::date and u.org_id = ? and u.metric = ?
                            order by g.day""")
                    .params(from, orgId, metric)
                    .query((rs, i) -> new DailyPoint(rs.getObject("day", LocalDate.class), rs.getDouble("total"),
                            rs.getLong("events")))
                    .list();
            return new DailySeries(metric, points);
        }
    }
}

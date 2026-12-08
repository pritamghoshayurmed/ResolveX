package com.resolvex.common.events;

import com.resolvex.common.json.Json;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * Wire format of every Kafka message.
 *
 * @param id         unique event id, used by consumers for idempotency
 * @param type       one of {@link EventTypes}
 * @param orgId      tenant the event belongs to (null for platform events)
 * @param source     producing service
 * @param occurredAt when the change happened
 * @param payload    event-specific body (snake_case)
 */
public record EventEnvelope(UUID id, String type, UUID orgId, String source, Instant occurredAt,
                            Map<String, Object> payload) {

    public <T> T payloadAs(Class<T> type) {
        return Json.convert(payload, type);
    }

    public static EventEnvelope parse(String json) {
        return Json.read(json, EventEnvelope.class);
    }
}

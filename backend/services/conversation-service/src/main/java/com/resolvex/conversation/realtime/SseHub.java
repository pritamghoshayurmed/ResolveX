package com.resolvex.conversation.realtime;

import com.resolvex.common.events.EventEnvelope;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArraySet;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Pushes conversation events to connected widgets over Server-Sent Events. Every instance consumes the
 * conversations topic with its own consumer group, so a message created on any replica reaches the
 * replica holding the visitor's stream.
 */
@Component
public class SseHub {

    private static final long TIMEOUT_MS = 30 * 60 * 1000L;

    private final Map<UUID, Set<SseEmitter>> emitters = new ConcurrentHashMap<>();

    public SseEmitter subscribe(UUID conversationId) {
        SseEmitter emitter = new SseEmitter(TIMEOUT_MS);
        Set<SseEmitter> set = emitters.computeIfAbsent(conversationId, k -> new CopyOnWriteArraySet<>());
        set.add(emitter);
        Runnable remove = () -> {
            set.remove(emitter);
            if (set.isEmpty()) {
                emitters.remove(conversationId, set);
            }
        };
        emitter.onCompletion(remove);
        emitter.onTimeout(remove);
        emitter.onError(e -> remove.run());
        send(emitter, "ready", Map.of("conversation_id", conversationId));
        return emitter;
    }

    public void publish(UUID conversationId, String event, Object data) {
        Set<SseEmitter> set = emitters.get(conversationId);
        if (set != null) {
            set.forEach(emitter -> send(emitter, event, data));
        }
    }

    @Scheduled(fixedRate = 20_000)
    public void heartbeat() {
        emitters.values().forEach(set -> set.forEach(emitter -> {
            try {
                emitter.send(SseEmitter.event().comment("keepalive"));
            } catch (IOException | IllegalStateException e) {
                emitter.completeWithError(e);
            }
        }));
    }

    @KafkaListener(topics = Topics.CONVERSATIONS,
            groupId = "conversation-service.sse-#{T(java.util.UUID).randomUUID()}",
            properties = "auto.offset.reset=latest")
    public void onEvent(String message) {
        EventEnvelope envelope = EventEnvelope.parse(message);
        Object conversationId = envelope.payload().get("conversation_id");
        if (conversationId == null) {
            return;
        }
        UUID id = UUID.fromString(conversationId.toString());
        switch (envelope.type()) {
            case EventTypes.MESSAGE_CREATED -> publish(id, "message", envelope.payload().get("message"));
            case EventTypes.CONVERSATION_UPDATED, EventTypes.HANDOFF_CREATED -> publish(id, "status", envelope.payload());
            default -> {
            }
        }
    }

    private static void send(SseEmitter emitter, String event, Object data) {
        try {
            emitter.send(SseEmitter.event().name(event).data(data));
        } catch (IOException | IllegalStateException e) {
            emitter.completeWithError(e);
        }
    }
}

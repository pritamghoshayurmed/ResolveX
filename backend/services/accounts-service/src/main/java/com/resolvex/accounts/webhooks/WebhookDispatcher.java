package com.resolvex.accounts.webhooks;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Sends queued deliveries and retries failures with backoff (30s, 2m, 10m, 1h, 6h): six attempts in all,
 * then the delivery is marked failed. Deliveries are claimed with a lease, so replicas share the work.
 */
@Component
public class WebhookDispatcher {

    private static final Logger log = LoggerFactory.getLogger(WebhookDispatcher.class);
    private static final List<Duration> BACKOFF = List.of(Duration.ofSeconds(30), Duration.ofMinutes(2),
            Duration.ofMinutes(10), Duration.ofHours(1), Duration.ofHours(6));
    private static final int MAX_ATTEMPTS = BACKOFF.size() + 1;

    private final WebhookStore store;
    private final WebhookSender sender;

    public WebhookDispatcher(WebhookStore store, WebhookSender sender) {
        this.store = store;
        this.sender = sender;
    }

    @Scheduled(fixedDelayString = "${resolvex.webhooks.poll-interval:2s}")
    public void dispatch() {
        for (WebhookStore.Delivery delivery : store.claimDue(25)) {
            try {
                deliver(delivery);
            } catch (RuntimeException e) {
                log.warn("Webhook delivery {} errored: {}", delivery.id(), e.toString());
            }
        }
    }

    private void deliver(WebhookStore.Delivery delivery) {
        WebhookStore.Endpoint endpoint = store.endpoint(delivery.endpointId()).orElse(null);
        if (endpoint == null) {
            return; // endpoint deleted: its deliveries are removed by the cascade
        }
        if (!"active".equals(endpoint.status())) {
            store.failed(delivery.id(), null, "Endpoint is disabled.");
            return;
        }
        WebhookSender.Result result = sender.send(endpoint.url(), endpoint.secret(), delivery.id(),
                delivery.eventType(), delivery.body());
        store.recordResult(endpoint.id(), result.statusCode(), result.error(), result.ok());
        if (result.ok()) {
            store.succeeded(delivery.id(), result.statusCode());
        } else if (delivery.attempts() >= MAX_ATTEMPTS) {
            store.failed(delivery.id(), result.statusCode(), result.error());
        } else {
            Instant next = Instant.now().plus(BACKOFF.get(delivery.attempts() - 1));
            store.retryAt(delivery.id(), next, result.statusCode(), result.error());
        }
    }

    @Scheduled(cron = "0 17 3 * * *")
    public void purge() {
        store.purgeOld();
    }
}

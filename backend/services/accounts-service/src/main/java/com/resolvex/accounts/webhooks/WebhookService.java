package com.resolvex.accounts.webhooks;

import com.resolvex.accounts.api.Dtos.CreateWebhookRequest;
import com.resolvex.accounts.api.Dtos.UpdateWebhookRequest;
import com.resolvex.accounts.api.Dtos.WebhookDto;
import com.resolvex.accounts.api.Dtos.WebhookTestResult;
import com.resolvex.accounts.api.Dtos.WebhookWithSecret;
import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.events.EventPublisher;
import com.resolvex.common.json.Json;
import com.resolvex.common.security.CurrentUser;
import com.resolvex.common.security.Tokens;
import com.resolvex.common.web.ApiException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WebhookService {

    private static final int MAX_ENDPOINTS = 10;

    private final WebhookStore store;
    private final WebhookSender sender;
    private final EventPublisher events;

    public WebhookService(WebhookStore store, WebhookSender sender, EventPublisher events) {
        this.store = store;
        this.sender = sender;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public List<WebhookDto> list(UUID orgId) {
        return store.list(orgId);
    }

    @Transactional
    public WebhookWithSecret create(CurrentUser user, CreateWebhookRequest request) {
        if (store.list(user.orgId()).size() >= MAX_ENDPOINTS) {
            throw ApiException.conflict("too_many_webhooks", "A workspace can have at most " + MAX_ENDPOINTS
                    + " webhook endpoints.");
        }
        String url = validUrl(request.url());
        List<String> eventTypes = validEvents(request.events());
        String secret = newSecret();
        UUID id = UUID.randomUUID();
        store.insert(id, user.orgId(), url, trim(request.description()), eventTypes, secret, user.userId());
        events.audit(AuditEvent.by(user, "webhook.created", "webhook", id, Map.of("url", url)));
        return new WebhookWithSecret(get(user.orgId(), id), secret);
    }

    @Transactional
    public WebhookDto update(CurrentUser user, UUID id, UpdateWebhookRequest request) {
        get(user.orgId(), id);
        String url = request.url() == null ? null : validUrl(request.url());
        List<String> eventTypes = request.events() == null ? null : validEvents(request.events());
        store.update(user.orgId(), id, url, request.description() == null ? null : trim(request.description()),
                eventTypes, request.status());
        events.audit(AuditEvent.by(user, "webhook.updated", "webhook", id, Map.of()));
        return get(user.orgId(), id);
    }

    @Transactional
    public WebhookWithSecret rollSecret(CurrentUser user, UUID id) {
        get(user.orgId(), id);
        String secret = newSecret();
        store.rollSecret(user.orgId(), id, secret);
        events.audit(AuditEvent.by(user, "webhook.secret_rolled", "webhook", id, Map.of()));
        return new WebhookWithSecret(get(user.orgId(), id), secret);
    }

    @Transactional
    public void delete(CurrentUser user, UUID id) {
        WebhookDto existing = get(user.orgId(), id);
        store.delete(user.orgId(), id);
        events.audit(AuditEvent.by(user, "webhook.deleted", "webhook", id, Map.of("url", existing.url())));
    }

    /** Sends a signed {@code webhook.test} event right away. Not transactional: no DB lock during the call. */
    public WebhookTestResult test(CurrentUser user, UUID id) {
        get(user.orgId(), id);
        WebhookStore.Endpoint endpoint = store.endpoint(id).orElseThrow(() -> ApiException.notFound("Webhook"));
        UUID eventId = UUID.randomUUID();
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("message", "This is a test event from ResolveX.");
        data.put("sent_by", user.email());
        String body = envelope(eventId, WebhookEvents.TEST, user.orgId(), Instant.now(), data);
        WebhookSender.Result result = sender.send(endpoint.url(), endpoint.secret(), eventId, WebhookEvents.TEST,
                body);
        store.recordResult(id, result.statusCode(), result.error(), result.ok());
        return new WebhookTestResult(result.ok(), result.statusCode(), result.error(), result.durationMs());
    }

    /** The JSON body every delivery carries. */
    public static String envelope(UUID eventId, String type, UUID orgId, Instant occurredAt, Map<String, Object> data) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("id", eventId);
        body.put("type", type);
        body.put("created_at", occurredAt);
        body.put("org_id", orgId);
        body.put("data", data == null ? Map.of() : data);
        return Json.write(body);
    }

    private WebhookDto get(UUID orgId, UUID id) {
        return store.find(orgId, id).orElseThrow(() -> ApiException.notFound("Webhook"));
    }

    private String validUrl(String raw) {
        try {
            return sender.validate(raw).toString();
        } catch (IllegalArgumentException e) {
            throw ApiException.validation("url", e.getMessage());
        }
    }

    private static List<String> validEvents(List<String> requested) {
        List<String> cleaned = requested.stream().map(String::trim).distinct().toList();
        for (String type : cleaned) {
            if (!WebhookEvents.isKnown(type)) {
                throw ApiException.validation("events", "Unknown event type: " + type);
            }
        }
        return cleaned.contains(WebhookEvents.ALL) ? List.of(WebhookEvents.ALL) : cleaned;
    }

    private static String newSecret() {
        return "whsec_" + Tokens.random(24);
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }
}

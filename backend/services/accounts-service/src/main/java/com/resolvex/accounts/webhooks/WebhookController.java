package com.resolvex.accounts.webhooks;

import com.resolvex.accounts.api.Dtos.CreateWebhookRequest;
import com.resolvex.accounts.api.Dtos.UpdateWebhookRequest;
import com.resolvex.accounts.api.Dtos.WebhookDto;
import com.resolvex.accounts.api.Dtos.WebhookEventType;
import com.resolvex.accounts.api.Dtos.WebhookTestResult;
import com.resolvex.accounts.api.Dtos.WebhookWithSecret;
import com.resolvex.common.security.CurrentUser;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@PreAuthorize("@perm.has('settings:manage')")
public class WebhookController {

    private final WebhookService webhooks;

    public WebhookController(WebhookService webhooks) {
        this.webhooks = webhooks;
    }

    @GetMapping("/v1/webhooks/event-types")
    public List<WebhookEventType> eventTypes() {
        return WebhookEvents.CATALOG;
    }

    @GetMapping("/v1/webhooks")
    public List<WebhookDto> list() {
        return webhooks.list(CurrentUser.get().orgId());
    }

    @PostMapping("/v1/webhooks")
    @ResponseStatus(HttpStatus.CREATED)
    public WebhookWithSecret create(@Valid @RequestBody CreateWebhookRequest request) {
        return webhooks.create(CurrentUser.get(), request);
    }

    @PatchMapping("/v1/webhooks/{id}")
    public WebhookDto update(@PathVariable UUID id, @Valid @RequestBody UpdateWebhookRequest request) {
        return webhooks.update(CurrentUser.get(), id, request);
    }

    @PostMapping("/v1/webhooks/{id}/roll-secret")
    public WebhookWithSecret rollSecret(@PathVariable UUID id) {
        return webhooks.rollSecret(CurrentUser.get(), id);
    }

    @PostMapping("/v1/webhooks/{id}/test")
    public WebhookTestResult test(@PathVariable UUID id) {
        return webhooks.test(CurrentUser.get(), id);
    }

    @DeleteMapping("/v1/webhooks/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        webhooks.delete(CurrentUser.get(), id);
    }
}

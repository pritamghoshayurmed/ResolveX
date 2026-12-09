package com.resolvex.accounts.apikeys;

import com.resolvex.accounts.api.Dtos.ApiKeyDto;
import com.resolvex.accounts.api.Dtos.ApiKeyWithSecret;
import com.resolvex.accounts.api.Dtos.ApiTokenRequest;
import com.resolvex.accounts.api.Dtos.ApiTokenResponse;
import com.resolvex.accounts.api.Dtos.CreateApiKeyRequest;
import com.resolvex.common.security.CurrentUser;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ApiKeyController {

    private final ApiKeyService apiKeys;

    public ApiKeyController(ApiKeyService apiKeys) {
        this.apiKeys = apiKeys;
    }

    @GetMapping("/v1/api-keys")
    @PreAuthorize("@perm.has('settings:manage')")
    public List<ApiKeyDto> list() {
        return apiKeys.list(CurrentUser.get().orgId());
    }

    @PostMapping("/v1/api-keys")
    @PreAuthorize("@perm.has('settings:manage')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiKeyWithSecret create(@Valid @RequestBody CreateApiKeyRequest request) {
        return apiKeys.create(CurrentUser.get(), request.name());
    }

    @PostMapping("/v1/api-keys/{id}/rotate")
    @PreAuthorize("@perm.has('settings:manage')")
    public ApiKeyWithSecret rotate(@PathVariable UUID id) {
        return apiKeys.rotate(CurrentUser.get(), id);
    }

    @DeleteMapping("/v1/api-keys/{id}")
    @PreAuthorize("@perm.has('settings:manage')")
    public ApiKeyDto revoke(@PathVariable UUID id) {
        return apiKeys.revoke(CurrentUser.get(), id);
    }

    /**
     * Public: exchanges an API key (X-API-Key header, or {"api_key": ...}) for a 15-minute access token that
     * works on every /v1 endpoint the key owner's role allows.
     */
    @PostMapping("/v1/auth/api-token")
    public ResponseEntity<ApiTokenResponse> token(@RequestHeader(name = "X-API-Key", required = false) String header,
                                                  @Valid @RequestBody(required = false) ApiTokenRequest body) {
        String key = header != null && !header.isBlank() ? header : body == null ? null : body.apiKey();
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store").body(apiKeys.exchange(key));
    }
}

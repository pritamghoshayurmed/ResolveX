package com.resolvex.accounts.apikeys;

import com.resolvex.accounts.api.Dtos.ApiKeyDto;
import com.resolvex.accounts.api.Dtos.ApiKeyWithSecret;
import com.resolvex.accounts.api.Dtos.ApiTokenResponse;
import com.resolvex.accounts.auth.TokenService;
import com.resolvex.accounts.store.MembershipStore;
import com.resolvex.accounts.store.RoleStore;
import com.resolvex.accounts.store.RoleStore.Role;
import com.resolvex.accounts.store.UserStore;
import com.resolvex.accounts.store.UserStore.User;
import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.events.EventPublisher;
import com.resolvex.common.security.CurrentUser;
import com.resolvex.common.security.Tokens;
import com.resolvex.common.web.ApiException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Workspace API keys. A key acts on behalf of the member who created it, with that member's current role:
 * it stops working when the key is revoked or the member leaves the workspace. Keys are exchanged for a
 * normal short-lived access token, so every service keeps verifying only JWTs.
 */
@Service
public class ApiKeyService {

    static final String KEY_PREFIX = "rx_live_";

    private final ApiKeyStore keys;
    private final UserStore users;
    private final MembershipStore memberships;
    private final RoleStore roles;
    private final TokenService tokens;
    private final EventPublisher events;

    public ApiKeyService(ApiKeyStore keys, UserStore users, MembershipStore memberships, RoleStore roles,
                         TokenService tokens, EventPublisher events) {
        this.keys = keys;
        this.users = users;
        this.memberships = memberships;
        this.roles = roles;
        this.tokens = tokens;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public List<ApiKeyDto> list(UUID orgId) {
        return keys.list(orgId);
    }

    @Transactional
    public ApiKeyWithSecret create(CurrentUser user, String name) {
        String secret = newSecret();
        UUID id = UUID.randomUUID();
        keys.insert(id, user.orgId(), name.trim(), displayPrefix(secret), lastFour(secret), Tokens.sha256(secret),
                user.userId());
        events.audit(AuditEvent.by(user, "api_key.created", "api_key", id, Map.of("name", name.trim())));
        return new ApiKeyWithSecret(get(user.orgId(), id), secret);
    }

    @Transactional
    public ApiKeyWithSecret rotate(CurrentUser user, UUID id) {
        ApiKeyDto existing = get(user.orgId(), id);
        String secret = newSecret();
        keys.rotate(user.orgId(), id, displayPrefix(secret), lastFour(secret), Tokens.sha256(secret));
        events.audit(AuditEvent.by(user, "api_key.rotated", "api_key", id, Map.of("name", existing.name())));
        return new ApiKeyWithSecret(get(user.orgId(), id), secret);
    }

    @Transactional
    public ApiKeyDto revoke(CurrentUser user, UUID id) {
        ApiKeyDto existing = get(user.orgId(), id);
        keys.revoke(user.orgId(), id);
        events.audit(AuditEvent.by(user, "api_key.revoked", "api_key", id, Map.of("name", existing.name())));
        return get(user.orgId(), id);
    }

    @Transactional
    public ApiTokenResponse exchange(String rawKey) {
        if (rawKey == null || !rawKey.startsWith(KEY_PREFIX)) {
            throw invalidKey();
        }
        ApiKeyStore.KeyOwner key = keys.findActiveByHash(Tokens.sha256(rawKey.trim())).orElseThrow(this::invalidKey);
        if (key.createdBy() == null) {
            throw ApiException.unauthorized("This API key's owner no longer exists. Create a new key.");
        }
        User user = users.find(key.createdBy()).filter(u -> "active".equals(u.status()))
                .orElseThrow(() -> ApiException.unauthorized("This API key's owner is disabled."));
        var membership = memberships.findForUser(key.orgId(), user.id()).filter(m -> "active".equals(m.status()))
                .orElseThrow(() -> ApiException.unauthorized("This API key's owner left the workspace."));
        Role role = roles.find(key.orgId(), membership.roleId())
                .orElseThrow(() -> ApiException.unauthorized("Invalid API key."));
        keys.touch(key.id());
        return new ApiTokenResponse(tokens.accessToken(user, key.orgId(), role), "bearer",
                tokens.accessTokenTtlSeconds());
    }

    private ApiKeyDto get(UUID orgId, UUID id) {
        return keys.find(orgId, id).orElseThrow(() -> ApiException.notFound("API key"));
    }

    private ApiException invalidKey() {
        return ApiException.unauthorized("Invalid or revoked API key.");
    }

    private static String newSecret() {
        return KEY_PREFIX + Tokens.random(30);
    }

    private static String displayPrefix(String secret) {
        return secret.substring(0, KEY_PREFIX.length() + 4);
    }

    private static String lastFour(String secret) {
        return secret.substring(secret.length() - 4);
    }
}

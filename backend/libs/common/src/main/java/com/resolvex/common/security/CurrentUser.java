package com.resolvex.common.security;

import com.resolvex.common.web.ApiException;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/**
 * The authenticated dashboard user, derived only from verified access-token claims. Tenant scoping
 * ({@link #orgId()}) must never come from request parameters.
 */
public record CurrentUser(UUID userId, UUID orgId, UUID roleId, String roleKey, String email, String name,
                          List<String> permissions) {

    public static final String CLAIM_ORG = "org_id";
    public static final String CLAIM_ROLE = "role_id";
    public static final String CLAIM_ROLE_KEY = "role_key";
    public static final String CLAIM_EMAIL = "email";
    public static final String CLAIM_NAME = "name";
    public static final String CLAIM_PERMS = "perms";

    public static CurrentUser get() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth instanceof JwtAuthenticationToken token) {
            return fromJwt(token.getToken());
        }
        throw ApiException.unauthorized("Authentication required.");
    }

    public static CurrentUser fromJwt(Jwt jwt) {
        List<String> perms = jwt.getClaimAsStringList(CLAIM_PERMS);
        return new CurrentUser(
                UUID.fromString(jwt.getSubject()),
                UUID.fromString(jwt.getClaimAsString(CLAIM_ORG)),
                parse(jwt.getClaimAsString(CLAIM_ROLE)),
                jwt.getClaimAsString(CLAIM_ROLE_KEY),
                jwt.getClaimAsString(CLAIM_EMAIL),
                jwt.getClaimAsString(CLAIM_NAME),
                perms == null ? List.of() : perms);
    }

    public boolean can(String permission) {
        return Permissions.grants(permissions, permission);
    }

    private static UUID parse(String value) {
        return value == null ? null : UUID.fromString(value);
    }
}

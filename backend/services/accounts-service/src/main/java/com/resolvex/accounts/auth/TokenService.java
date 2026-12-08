package com.resolvex.accounts.auth;

import com.resolvex.accounts.config.AccountsProperties;
import com.resolvex.accounts.store.RefreshTokenStore;
import com.resolvex.accounts.store.RoleStore.Role;
import com.resolvex.accounts.store.UserStore.User;
import com.resolvex.common.security.CurrentUser;
import com.resolvex.common.security.Tokens;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.ResponseCookie;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

/** Issues short-lived RS256 access tokens and rotating opaque refresh tokens (httpOnly cookie). */
@Service
public class TokenService {

    public static final String REFRESH_COOKIE = "rx_refresh";
    private static final String REFRESH_COOKIE_PATH = "/v1/auth";

    private final JwtEncoder encoder;
    private final AccountsProperties props;
    private final RefreshTokenStore refreshTokens;

    public TokenService(JwtEncoder encoder, AccountsProperties props, RefreshTokenStore refreshTokens) {
        this.encoder = encoder;
        this.props = props;
        this.refreshTokens = refreshTokens;
    }

    public String accessToken(User user, UUID orgId, Role role) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(props.jwtIssuer())
                .subject(user.id().toString())
                .issuedAt(now)
                .expiresAt(now.plus(props.accessTokenTtl()))
                .id(UUID.randomUUID().toString())
                .claim(CurrentUser.CLAIM_ORG, orgId.toString())
                .claim(CurrentUser.CLAIM_ROLE, role.id().toString())
                .claim(CurrentUser.CLAIM_ROLE_KEY, role.key())
                .claim(CurrentUser.CLAIM_EMAIL, user.email())
                .claim(CurrentUser.CLAIM_NAME, user.fullName())
                .claim(CurrentUser.CLAIM_PERMS, role.permissions())
                .build();
        JwsHeader header = JwsHeader.with(SignatureAlgorithm.RS256).type("JWT").build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    public long accessTokenTtlSeconds() {
        return props.accessTokenTtl().toSeconds();
    }

    /** Creates a refresh token; pass the previous token's family to continue a rotation chain. */
    public String newRefreshToken(UUID userId, UUID orgId, UUID familyId) {
        String token = Tokens.random(32);
        refreshTokens.insert(UUID.randomUUID(), userId, orgId, Tokens.sha256(token),
                familyId == null ? UUID.randomUUID() : familyId, Instant.now().plus(props.refreshTokenTtl()));
        return token;
    }

    public ResponseCookie refreshCookie(String token) {
        return ResponseCookie.from(REFRESH_COOKIE, token)
                .httpOnly(true)
                .secure(props.refreshCookieSecure())
                .sameSite("Strict")
                .path(REFRESH_COOKIE_PATH)
                .maxAge(props.refreshTokenTtl())
                .build();
    }

    public ResponseCookie clearedRefreshCookie() {
        return ResponseCookie.from(REFRESH_COOKIE, "")
                .httpOnly(true)
                .secure(props.refreshCookieSecure())
                .sameSite("Strict")
                .path(REFRESH_COOKIE_PATH)
                .maxAge(0)
                .build();
    }
}

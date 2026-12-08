package com.resolvex.accounts.auth;

import com.resolvex.accounts.api.Dtos.LoginRequest;
import com.resolvex.accounts.api.Dtos.MeResponse;
import com.resolvex.accounts.api.Dtos.SignupRequest;
import com.resolvex.accounts.api.Dtos.SwitchOrgRequest;
import com.resolvex.accounts.api.Dtos.TokenResponse;
import com.resolvex.accounts.auth.AuthService.AuthResult;
import com.resolvex.accounts.config.SigningKeys;
import com.resolvex.common.security.CurrentUser;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AuthController {

    private final AuthService auth;
    private final TokenService tokens;
    private final SigningKeys keys;

    public AuthController(AuthService auth, TokenService tokens, SigningKeys keys) {
        this.auth = auth;
        this.tokens = tokens;
        this.keys = keys;
    }

    @PostMapping("/v1/auth/signup")
    public ResponseEntity<TokenResponse> signup(@Valid @RequestBody SignupRequest request) {
        return withCookie(HttpStatus.CREATED, auth.signup(request));
    }

    @PostMapping("/v1/auth/login")
    public ResponseEntity<TokenResponse> login(@Valid @RequestBody LoginRequest request) {
        return withCookie(HttpStatus.OK, auth.login(request.email(), request.password()));
    }

    @PostMapping("/v1/auth/refresh")
    public ResponseEntity<TokenResponse> refresh(
            @CookieValue(name = TokenService.REFRESH_COOKIE, required = false) String refreshToken) {
        return withCookie(HttpStatus.OK, auth.refresh(refreshToken));
    }

    @PostMapping("/v1/auth/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = TokenService.REFRESH_COOKIE, required = false) String refreshToken) {
        auth.logout(refreshToken);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, tokens.clearedRefreshCookie().toString())
                .build();
    }

    @PostMapping("/v1/auth/switch-org")
    public ResponseEntity<TokenResponse> switchOrg(
            @Valid @RequestBody SwitchOrgRequest request,
            @CookieValue(name = TokenService.REFRESH_COOKIE, required = false) String refreshToken) {
        return withCookie(HttpStatus.OK, auth.switchOrganization(CurrentUser.get(), request.orgId(), refreshToken));
    }

    @GetMapping("/v1/auth/me")
    public MeResponse me() {
        return auth.me(CurrentUser.get());
    }

    /** Public keys other services use to verify access tokens. */
    @GetMapping("/.well-known/jwks.json")
    public Map<String, Object> jwks() {
        return keys.publicJwkSet().toJSONObject();
    }

    private ResponseEntity<TokenResponse> withCookie(HttpStatus status, AuthResult result) {
        return ResponseEntity.status(status)
                .header(HttpHeaders.SET_COOKIE, tokens.refreshCookie(result.refreshToken()).toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(result.body());
    }
}

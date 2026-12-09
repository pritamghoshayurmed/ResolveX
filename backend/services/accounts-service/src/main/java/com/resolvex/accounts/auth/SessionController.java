package com.resolvex.accounts.auth;

import com.resolvex.accounts.api.Dtos.SessionsDto;
import com.resolvex.accounts.store.RefreshTokenStore;
import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.events.EventPublisher;
import com.resolvex.common.security.CurrentUser;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** The signed-in user's own sessions (refresh-token families) across devices. */
@RestController
public class SessionController {

    private final RefreshTokenStore refreshTokens;
    private final TokenService tokens;
    private final EventPublisher events;

    public SessionController(RefreshTokenStore refreshTokens, TokenService tokens, EventPublisher events) {
        this.refreshTokens = refreshTokens;
        this.tokens = tokens;
        this.events = events;
    }

    @GetMapping("/v1/sessions")
    public SessionsDto sessions() {
        return new SessionsDto(refreshTokens.countActiveFamilies(CurrentUser.get().userId()));
    }

    /** Signs out every device, this one included; access tokens already issued expire within minutes. */
    @DeleteMapping("/v1/sessions")
    @Transactional
    public ResponseEntity<Void> signOutEverywhere() {
        CurrentUser user = CurrentUser.get();
        int revoked = refreshTokens.revokeAllForUser(user.userId());
        events.audit(AuditEvent.by(user, "sessions.revoked_all", "user", user.userId(), Map.of("tokens", revoked)));
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, tokens.clearedRefreshCookie().toString())
                .build();
    }
}

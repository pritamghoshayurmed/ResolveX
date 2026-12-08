package com.resolvex.accounts.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "resolvex.accounts")
public record AccountsProperties(
        String jwtPrivateKeyPath,
        boolean jwtGenerateIfMissing,
        String jwtIssuer,
        Duration accessTokenTtl,
        Duration refreshTokenTtl,
        boolean refreshCookieSecure,
        String appBaseUrl,
        Duration invitationTtl,
        int trialDays) {
}

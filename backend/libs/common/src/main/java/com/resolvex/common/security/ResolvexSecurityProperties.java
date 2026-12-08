package com.resolvex.common.security;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param publicPaths   Ant-style paths that need no dashboard token (auth endpoints, public widget API, webhooks).
 * @param internalToken shared secret required on {@code /internal/**} service-to-service calls.
 */
@ConfigurationProperties(prefix = "resolvex.security")
public record ResolvexSecurityProperties(List<String> publicPaths, String internalToken) {

    public ResolvexSecurityProperties {
        publicPaths = publicPaths == null ? List.of() : List.copyOf(publicPaths);
    }
}

package com.resolvex.gateway;

import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.cloud.gateway.route.builder.RouteLocatorBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpStatus;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsWebFilter;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;
import org.springframework.web.server.WebFilter;

/**
 * Single public entry point. Routes /v1/** by bounded context, never exposes /internal/**, and applies CORS
 * for the dashboard. Authentication is enforced by each service (zero trust), so the gateway stays thin.
 * Public widget endpoints get permissive CORS here; origin allow-lists are enforced per widget downstream.
 */
@SpringBootApplication
public class GatewayApplication {

    public static void main(String[] args) {
        SpringApplication.run(GatewayApplication.class, args);
    }

    @Bean
    RouteLocator routes(RouteLocatorBuilder builder,
                        @Value("${resolvex.services.accounts-url}") String accounts,
                        @Value("${resolvex.services.agent-url}") String agent,
                        @Value("${resolvex.services.knowledge-url}") String knowledge,
                        @Value("${resolvex.services.conversation-url}") String conversation,
                        @Value("${resolvex.services.voice-url}") String voice,
                        @Value("${resolvex.services.analytics-url}") String analytics) {
        return builder.routes()
                .route("accounts", r -> r.path("/v1/auth/**", "/v1/organization", "/v1/organization/**",
                                "/v1/settings", "/v1/settings/**", "/v1/team/**", "/v1/roles", "/v1/roles/**",
                                "/v1/permissions", "/v1/invitations", "/v1/invitations/**", "/v1/departments",
                                "/v1/departments/**", "/v1/audit-logs", "/v1/api-keys", "/v1/api-keys/**",
                                "/v1/webhooks", "/v1/webhooks/**", "/v1/notifications", "/v1/notifications/**",
                                "/v1/sessions", "/v1/sessions/**", "/.well-known/jwks.json")
                        .uri(accounts))
                .route("agents", r -> r.path("/v1/agents", "/v1/agents/**", "/v1/widgets", "/v1/widgets/**",
                                "/v1/tools")
                        .uri(agent))
                .route("knowledge", r -> r.path("/v1/knowledge-bases", "/v1/knowledge-bases/**", "/v1/documents/**")
                        .uri(knowledge))
                .route("conversations", r -> r.path("/v1/conversations", "/v1/conversations/**", "/v1/handoffs",
                                "/v1/handoffs/**", "/v1/tickets", "/v1/tickets/**", "/v1/public/**", "/widget.js")
                        .uri(conversation))
                .route("voice", r -> r.path("/v1/voice/**", "/v1/calls", "/v1/calls/**")
                        .uri(voice))
                .route("analytics", r -> r.path("/v1/usage", "/v1/usage/**", "/v1/analytics/**")
                        .uri(analytics))
                .build();
    }

    /** Defence in depth: internal endpoints are never reachable through the public entry point. */
    @Bean
    WebFilter blockInternal() {
        return (exchange, chain) -> {
            if (exchange.getRequest().getPath().value().startsWith("/internal/")) {
                exchange.getResponse().setStatusCode(HttpStatus.NOT_FOUND);
                return exchange.getResponse().setComplete();
            }
            return chain.filter(exchange);
        };
    }

    @Bean
    CorsWebFilter corsWebFilter(@Value("${resolvex.cors.allowed-origins}") List<String> allowedOrigins) {
        CorsConfiguration dashboard = new CorsConfiguration();
        dashboard.setAllowedOrigins(allowedOrigins);
        dashboard.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        dashboard.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-Request-Id", "Idempotency-Key"));
        dashboard.setExposedHeaders(List.of("X-Request-Id"));
        dashboard.setAllowCredentials(true);
        dashboard.setMaxAge(3600L);

        CorsConfiguration widget = new CorsConfiguration();
        widget.addAllowedOriginPattern("*");
        widget.setAllowedMethods(List.of("GET", "POST", "OPTIONS"));
        widget.setAllowedHeaders(List.of("Authorization", "Content-Type", "Idempotency-Key"));
        widget.setAllowCredentials(false);
        widget.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/v1/public/**", widget);
        source.registerCorsConfiguration("/widget.js", widget);
        source.registerCorsConfiguration("/**", dashboard);
        return new CorsWebFilter(source);
    }
}

package com.resolvex.common.security;

import jakarta.servlet.http.HttpServletRequest;
import java.util.ArrayList;
import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.util.AntPathMatcher;

/**
 * One stateless security model for every servlet service:
 * <ul>
 *   <li>dashboard APIs: RS256 access tokens issued by accounts-service, verified against its JWKS;</li>
 *   <li>{@code /internal/**}: shared service token ({@link InternalTokenFilter});</li>
 *   <li>configured public paths: no dashboard token (they may carry their own, e.g. widget sessions).</li>
 * </ul>
 */
@Configuration(proxyBeanMethods = false)
@EnableMethodSecurity
@EnableConfigurationProperties(ResolvexSecurityProperties.class)
public class ResolvexSecurityConfiguration {

    private static final List<String> ALWAYS_PUBLIC = List.of(
            "/actuator/health", "/actuator/health/**", "/actuator/info", "/actuator/prometheus", "/error");

    @Bean
    SecurityFilterChain resolvexSecurityFilterChain(HttpSecurity http, ResolvexSecurityProperties props)
            throws Exception {
        List<String> publicPaths = new ArrayList<>(ALWAYS_PUBLIC);
        publicPaths.addAll(props.publicPaths());
        String[] publicArray = publicPaths.toArray(String[]::new);

        http.csrf(csrf -> csrf.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .httpBasic(b -> b.disable())
                .formLogin(f -> f.disable())
                .logout(l -> l.disable())
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(publicArray).permitAll()
                        .requestMatchers("/internal/**").hasAuthority(InternalTokenFilter.AUTHORITY)
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth -> oauth
                        .bearerTokenResolver(bearerTokenResolver(publicPaths))
                        .authenticationEntryPoint(JsonSecurityErrorHandlers.entryPoint())
                        .accessDeniedHandler(JsonSecurityErrorHandlers.accessDenied())
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter())))
                .exceptionHandling(e -> e
                        .authenticationEntryPoint(JsonSecurityErrorHandlers.entryPoint())
                        .accessDeniedHandler(JsonSecurityErrorHandlers.accessDenied()))
                .addFilterBefore(new InternalTokenFilter(props.internalToken()), BearerTokenAuthenticationFilter.class);
        return http.build();
    }

    /** Public and internal paths never have their Authorization header interpreted as a dashboard JWT. */
    static BearerTokenResolver bearerTokenResolver(List<String> publicPaths) {
        DefaultBearerTokenResolver delegate = new DefaultBearerTokenResolver();
        AntPathMatcher matcher = new AntPathMatcher();
        return (HttpServletRequest request) -> {
            String path = request.getRequestURI().substring(request.getContextPath().length());
            if (path.startsWith("/internal/") || publicPaths.stream().anyMatch(p -> matcher.match(p, path))) {
                return null;
            }
            return delegate.resolve(request);
        };
    }

    static Converter<Jwt, AbstractAuthenticationToken> jwtAuthenticationConverter() {
        JwtGrantedAuthoritiesConverter authorities = new JwtGrantedAuthoritiesConverter();
        authorities.setAuthoritiesClaimName(CurrentUser.CLAIM_PERMS);
        authorities.setAuthorityPrefix("");
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(authorities);
        return converter;
    }

    @Bean(name = "perm")
    @ConditionalOnMissingBean(name = "perm")
    PermissionChecker perm() {
        return new PermissionChecker();
    }
}

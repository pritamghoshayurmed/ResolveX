package com.resolvex.common.security;

import com.resolvex.common.json.Json;
import com.resolvex.common.web.ErrorResponse;
import com.resolvex.common.web.RequestIdFilter;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.slf4j.MDC;
import org.springframework.http.MediaType;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;

/** 401/403 responses rendered in the standard error envelope instead of Spring's defaults. */
public final class JsonSecurityErrorHandlers {

    private JsonSecurityErrorHandlers() {
    }

    public static AuthenticationEntryPoint entryPoint() {
        return (request, response, ex) -> write(response, HttpServletResponse.SC_UNAUTHORIZED, "unauthorized",
                "Authentication required or token expired.");
    }

    public static AccessDeniedHandler accessDenied() {
        return (request, response, ex) -> write(response, HttpServletResponse.SC_FORBIDDEN, "forbidden",
                "You do not have permission to perform this action.");
    }

    private static void write(HttpServletResponse response, int status, String code, String message) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write(Json.write(ErrorResponse.of(code, message, List.of(), MDC.get(RequestIdFilter.MDC_KEY))));
    }
}

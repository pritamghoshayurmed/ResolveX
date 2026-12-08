package com.resolvex.common.web;

import java.util.List;

/** Wire format for every error returned by a ResolveX service. */
public record ErrorResponse(Body error) {

    public static ErrorResponse of(String code, String message, List<ApiException.FieldError> fieldErrors, String requestId) {
        return new ErrorResponse(new Body(code, message, fieldErrors == null ? List.of() : fieldErrors, requestId));
    }

    public record Body(String code, String message, List<ApiException.FieldError> fieldErrors, String requestId) {
    }
}

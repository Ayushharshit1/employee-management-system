package com.ems.exception;

import java.time.Instant;
import java.util.Map;

/**
 * Consistent JSON payload returned whenever an API request fails.
 */
public record ErrorResponse(
        boolean success,
        String message,
        String errorCode,
        String path,
        Map<String, String> fieldErrors,
        Instant timestamp
) {
    public static ErrorResponse of(String message, String errorCode, String path) {
        return new ErrorResponse(false, message, errorCode, path, null, Instant.now());
    }

    public static ErrorResponse validation(String message, String path, Map<String, String> fieldErrors) {
        return new ErrorResponse(false, message, "VALIDATION_ERROR", path, fieldErrors, Instant.now());
    }
}

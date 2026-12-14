package com.bookease.backend.common;

import java.time.Instant;
import java.util.Map;

/** The single error shape every endpoint returns, so the frontend can handle errors in one place. */
public record ApiError(Instant timestamp, int status, String message, Map<String, String> fieldErrors) {

    public static ApiError of(int status, String message) {
        return new ApiError(Instant.now(), status, message, Map.of());
    }
}

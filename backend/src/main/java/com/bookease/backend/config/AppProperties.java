package com.bookease.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.ZoneId;
import java.util.List;

/**
 * Typed access to the "app.*" settings in application.yml.
 */
@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String timezone,
        int slotIntervalMinutes,
        List<String> corsOrigins,
        Jwt jwt,
        Admin admin
) {
    public record Jwt(String secret, long expirationMinutes) {}

    public record Admin(String email, String password, String name) {}

    public ZoneId zoneId() {
        return ZoneId.of(timezone);
    }
}

package com.bookease.backend.security;

import com.bookease.backend.user.Role;

/**
 * What we know about the caller after their JWT is verified.
 * Injected into controllers with @AuthenticationPrincipal.
 */
public record AuthenticatedUser(Long id, String email, Role role) {

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }
}

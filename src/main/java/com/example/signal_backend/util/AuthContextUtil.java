package com.example.signal_backend.util;

import org.springframework.security.core.Authentication;

public final class AuthContextUtil {

    private AuthContextUtil() {
    }

    public static Long extractUserId(Authentication authentication) {
        if (authentication == null || authentication.getPrincipal() == null) {
            return null;
        }

        Object principal = authentication.getPrincipal();
        if (principal instanceof Long) {
            return (Long) principal;
        }

        if (principal instanceof String) {
            try {
                return Long.parseLong((String) principal);
            } catch (NumberFormatException ignored) {
                return null;
            }
        }

        return null;
    }
}

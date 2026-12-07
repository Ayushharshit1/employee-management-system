package com.ems.user.dto;

import java.time.Instant;
import java.util.Set;

public record UserResponse(
        Long id,
        String email,
        boolean active,
        Set<String> roles,
        Instant createdAt,
        Instant updatedAt
) {
}

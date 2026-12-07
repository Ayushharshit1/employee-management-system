package com.ems.auth.dto;

import java.util.Set;

public record UserSummaryDto(
        Long id,
        String email,
        boolean active,
        Set<String> roles
) {
}

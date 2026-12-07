package com.ems.user.dto;

import com.ems.enums.RoleName;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.Set;

public record UpdateUserRequest(
        @NotEmpty(message = "At least one role is required")
        Set<RoleName> roles,

        @NotNull(message = "Active flag is required")
        Boolean active
) {
}

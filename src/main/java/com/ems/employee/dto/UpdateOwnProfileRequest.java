package com.ems.employee.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Restricts self-service updates so employees can modify only contact details.
 */
public record UpdateOwnProfileRequest(
        @NotBlank(message = "Phone number is required")
        @Pattern(regexp = "^[+]?[0-9\\-\\s()]{7,20}$", message = "Phone number format is invalid")
        String phone,

        @Size(max = 255, message = "Address cannot exceed 255 characters")
        String address
) {
}

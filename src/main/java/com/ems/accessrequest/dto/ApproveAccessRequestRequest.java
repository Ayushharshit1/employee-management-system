package com.ems.accessrequest.dto;

import com.ems.enums.RoleName;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Administrative approval payload requiring explicit role selection.
 */
public record ApproveAccessRequestRequest(
        @NotNull(message = "Assigned role is required")
        RoleName role,

        @Size(max = 500, message = "Reviewer notes cannot exceed 500 characters")
        String reviewerNotes
) {
}

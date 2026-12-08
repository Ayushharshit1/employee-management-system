package com.ems.accessrequest.dto;

import com.ems.enums.AccessRequestStatus;
import com.ems.enums.RoleName;

import java.time.Instant;

public record AccessRequestResponse(
        Long id,
        String fullName,
        String email,
        String organization,
        String reason,
        AccessRequestStatus status,
        RoleName assignedRole,
        Long reviewedBy,
        String reviewerEmail,
        String reviewerNotes,
        Instant reviewedAt,
        Instant createdAt,
        Instant updatedAt
) {
}

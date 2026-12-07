package com.ems.department.dto;

import java.time.Instant;

public record DepartmentResponse(
        Long departmentId,
        String departmentName,
        String departmentCode,
        String description,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {
}

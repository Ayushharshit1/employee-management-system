package com.ems.reporting.dto;

public record DepartmentEmployeeCountDto(
        Long departmentId,
        String departmentName,
        String departmentCode,
        boolean active,
        long totalEmployees,
        long activeEmployees
) {
}

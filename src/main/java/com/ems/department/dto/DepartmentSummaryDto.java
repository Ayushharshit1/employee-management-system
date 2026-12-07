package com.ems.department.dto;

public record DepartmentSummaryDto(
        Long departmentId,
        String departmentName,
        String departmentCode
) {
}

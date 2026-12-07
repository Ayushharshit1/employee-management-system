package com.ems.employee.dto;

import com.ems.department.dto.DepartmentSummaryDto;
import com.ems.enums.EmploymentStatus;

import java.time.Instant;
import java.time.LocalDate;

public record EmployeeResponse(
        Long employeeId,
        String employeeCode,
        String firstName,
        String lastName,
        String email,
        String phone,
        LocalDate dateOfBirth,
        LocalDate dateOfJoining,
        String designation,
        DepartmentSummaryDto department,
        EmploymentStatus employmentStatus,
        String address,
        Long userId,
        Instant createdAt,
        Instant updatedAt
) {
}

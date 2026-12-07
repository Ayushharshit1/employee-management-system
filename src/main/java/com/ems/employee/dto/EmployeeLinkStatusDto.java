package com.ems.employee.dto;

public record EmployeeLinkStatusDto(
        boolean linked,
        Long employeeId
) {
}

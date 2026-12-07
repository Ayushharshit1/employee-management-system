package com.ems.reporting.dto;

public record EmployeeSummaryReport(
        long totalEmployees,
        long activeEmployees,
        long inactiveEmployees,
        long onLeaveEmployees
) {
}

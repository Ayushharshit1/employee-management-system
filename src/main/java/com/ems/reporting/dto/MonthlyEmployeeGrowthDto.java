package com.ems.reporting.dto;

public record MonthlyEmployeeGrowthDto(
        int month,
        long newHires,
        long cumulativeEmployees
) {
}

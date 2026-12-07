package com.ems.reporting.dto;

import java.util.List;

public record MonthlyEmployeeGrowthReport(
        int year,
        List<MonthlyEmployeeGrowthDto> months
) {
}

package com.ems.reporting.dto;

import java.util.List;

public record MonthlyLeaveReport(
        int year,
        List<MonthlyLeaveStatDto> months
) {
}

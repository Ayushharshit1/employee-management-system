package com.ems.reporting.dto;

import java.math.BigDecimal;

public record MonthlyLeaveStatDto(
        int month,
        long totalRequests,
        long approvedRequests,
        long pendingRequests,
        long rejectedRequests,
        BigDecimal approvedDays
) {
}

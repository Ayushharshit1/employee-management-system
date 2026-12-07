package com.ems.reporting.dto;

public record LeaveSummaryReport(
        long totalRequests,
        long pendingRequests,
        long approvedRequests,
        long rejectedRequests,
        long cancelledRequests
) {
}

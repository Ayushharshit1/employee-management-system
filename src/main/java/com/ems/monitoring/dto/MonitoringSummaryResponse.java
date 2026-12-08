package com.ems.monitoring.dto;

public record MonitoringSummaryResponse(
        long totalUsers,
        long activeUsers,
        long deactivatedUsers,
        long pendingAccessRequests,
        long recentSuccessfulLogins24h,
        long recentFailedLogins24h
) {
}

package com.ems.monitoring.dto;

import com.ems.audit.dto.AuditLogResponse;
import com.ems.user.dto.UserResponse;

import java.util.List;

public record AdminUserActivityDetailResponse(
        UserResponse user,
        List<AuditLogResponse> recentActivity
) {
}

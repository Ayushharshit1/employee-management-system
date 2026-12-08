package com.ems.monitoring.controller;

import com.ems.audit.dto.AuditLogResponse;
import com.ems.common.ApiResponse;
import com.ems.common.PageResponse;
import com.ems.enums.AuditAction;
import com.ems.enums.RoleName;
import com.ems.monitoring.dto.AdminUserActivityDetailResponse;
import com.ems.monitoring.dto.MonitoringSummaryResponse;
import com.ems.monitoring.service.AdminMonitoringService;
import com.ems.user.dto.UserResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/v1/admin/monitoring")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
@Tag(name = "Admin Monitoring", description = "Administrator-only security telemetry, login history, and user activity")
public class AdminMonitoringController {

    private final AdminMonitoringService monitoringService;

    @GetMapping("/summary")
    @Operation(summary = "Retrieve monitoring KPI counts (ADMIN only)")
    public ResponseEntity<ApiResponse<MonitoringSummaryResponse>> getSummary() {
        return ResponseEntity.ok(ApiResponse.ok(
                "Monitoring summary retrieved successfully",
                monitoringService.getSummary()
        ));
    }

    @GetMapping("/users")
    @Operation(summary = "List users with lastLoginAt and filters for role, active status, email, or login date range (ADMIN only)")
    public ResponseEntity<ApiResponse<PageResponse<UserResponse>>> getMonitoredUsers(
            @RequestParam(required = false) String email,
            @RequestParam(required = false) RoleName role,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Monitored users retrieved successfully",
                monitoringService.getMonitoredUsers(email, role, active, from, to, pageable)
        ));
    }

    @GetMapping("/users/{userId}")
    @Operation(summary = "Retrieve single user profile summary and recent audit activity (ADMIN only)")
    public ResponseEntity<ApiResponse<AdminUserActivityDetailResponse>> getUserDetail(@PathVariable Long userId) {
        return ResponseEntity.ok(ApiResponse.ok(
                "User activity detail retrieved successfully",
                monitoringService.getUserDetail(userId)
        ));
    }

    @GetMapping("/login-activity")
    @Operation(summary = "List authentication attempts (success, failure, logout) ordered newest-first (ADMIN only)")
    public ResponseEntity<ApiResponse<PageResponse<AuditLogResponse>>> getLoginActivity(
            @RequestParam(required = false) String email,
            @RequestParam(required = false) RoleName role,
            @RequestParam(required = false) String outcome,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @ParameterObject @PageableDefault(size = 25) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Login activity retrieved successfully",
                monitoringService.getLoginActivity(email, role, outcome, from, to, pageable)
        ));
    }

    @GetMapping("/user-activity")
    @Operation(summary = "List filterable user and administrative activity across the system (ADMIN only)")
    public ResponseEntity<ApiResponse<PageResponse<AuditLogResponse>>> getUserActivity(
            @RequestParam(required = false) String email,
            @RequestParam(required = false) RoleName role,
            @RequestParam(required = false) AuditAction action,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @ParameterObject @PageableDefault(size = 25) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "User activity retrieved successfully",
                monitoringService.getUserActivity(email, role, action, from, to, pageable)
        ));
    }
}

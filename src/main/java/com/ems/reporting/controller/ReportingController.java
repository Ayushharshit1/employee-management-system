package com.ems.reporting.controller;

import com.ems.common.ApiResponse;
import com.ems.common.PageResponse;
import com.ems.leave.dto.LeaveRequestResponse;
import com.ems.reporting.dto.DepartmentEmployeeCountDto;
import com.ems.reporting.dto.EmployeeSummaryReport;
import com.ems.reporting.dto.LeaveSummaryReport;
import com.ems.reporting.dto.MonthlyEmployeeGrowthReport;
import com.ems.reporting.dto.MonthlyLeaveReport;
import com.ems.reporting.service.ReportingService;
import com.ems.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/reports")
@RequiredArgsConstructor
@Tag(name = "Reporting", description = "HR and Admin summary reports, department counts, and leave analytics")
public class ReportingController {

    private final ReportingService reportingService;

    @GetMapping("/employees/summary")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Get total, active, inactive, and on-leave employee counts (ADMIN or HR)")
    public ResponseEntity<ApiResponse<EmployeeSummaryReport>> getEmployeeSummary() {
        return ResponseEntity.ok(ApiResponse.ok(
                "Employee summary report generated",
                reportingService.getEmployeeSummary()
        ));
    }

    @GetMapping("/employees/by-department")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Get employee counts grouped by department (ADMIN or HR)")
    public ResponseEntity<ApiResponse<List<DepartmentEmployeeCountDto>>> getEmployeesByDepartment() {
        return ResponseEntity.ok(ApiResponse.ok(
                "Department employee counts generated",
                reportingService.getEmployeeCountsByDepartment()
        ));
    }

    @GetMapping("/leaves/summary")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Get pending, approved, rejected, and cancelled leave counts (ADMIN or HR)")
    public ResponseEntity<ApiResponse<LeaveSummaryReport>> getLeaveSummary() {
        return ResponseEntity.ok(ApiResponse.ok(
                "Leave summary report generated",
                reportingService.getLeaveSummary()
        ));
    }

    @GetMapping("/leaves/monthly")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Get monthly leave statistics for a given year (ADMIN or HR)")
    public ResponseEntity<ApiResponse<MonthlyLeaveReport>> getMonthlyLeaves(
            @RequestParam(required = false) Integer year
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Monthly leave statistics generated",
                reportingService.getMonthlyLeaveStats(year)
        ));
    }

    @GetMapping("/employees/monthly-growth")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Get monthly employee hiring and cumulative headcount growth for a year (ADMIN or HR)")
    public ResponseEntity<ApiResponse<MonthlyEmployeeGrowthReport>> getEmployeeMonthlyGrowth(
            @RequestParam(required = false) Integer year
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Monthly employee growth report generated",
                reportingService.getMonthlyEmployeeGrowth(year)
        ));
    }

    @GetMapping("/employees/{employeeId}/leaves")
    @Operation(summary = "Get paginated leave history for an employee (ADMIN/HR for any, EMPLOYEE for self only)")
    public ResponseEntity<ApiResponse<PageResponse<LeaveRequestResponse>>> getEmployeeLeaveHistory(
            @PathVariable Long employeeId,
            @AuthenticationPrincipal CustomUserDetails principal,
            @ParameterObject
            @PageableDefault(size = 20, sort = "appliedAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Employee leave history report generated",
                reportingService.getEmployeeLeaveHistory(employeeId, principal, pageable)
        ));
    }
}

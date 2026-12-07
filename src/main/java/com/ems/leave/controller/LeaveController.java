package com.ems.leave.controller;

import com.ems.common.ApiResponse;
import com.ems.common.PageResponse;
import com.ems.enums.LeaveStatus;
import com.ems.leave.dto.AllocateLeaveBalanceRequest;
import com.ems.leave.dto.ApplyLeaveRequest;
import com.ems.leave.dto.LeaveBalanceResponse;
import com.ems.leave.dto.LeaveRequestResponse;
import com.ems.leave.dto.LeaveReviewRequest;
import com.ems.leave.service.LeaveService;
import com.ems.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/leaves")
@RequiredArgsConstructor
@Tag(name = "Leave Management", description = "Leave applications, balances, cancellations, and HR/Admin approvals")
public class LeaveController {

    private final LeaveService leaveService;

    @PostMapping
    @Operation(summary = "Submit a leave request for the currently logged-in employee")
    public ResponseEntity<ApiResponse<LeaveRequestResponse>> applyLeave(
            @Valid @RequestBody ApplyLeaveRequest request,
            @AuthenticationPrincipal CustomUserDetails principal
    ) {
        LeaveRequestResponse created = leaveService.applyLeave(principal.getUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Leave request submitted successfully", created));
    }

    @GetMapping("/my")
    @Operation(summary = "View own leave request history (paginated)")
    public ResponseEntity<ApiResponse<PageResponse<LeaveRequestResponse>>> getMyLeaves(
            @AuthenticationPrincipal CustomUserDetails principal,
            @ParameterObject
            @PageableDefault(size = 20, sort = "appliedAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Leave history retrieved successfully",
                leaveService.getMyLeaveRequests(principal.getUserId(), pageable)
        ));
    }

    @GetMapping("/my/balances")
    @Operation(summary = "View own leave balances for a year (defaults to current year)")
    public ResponseEntity<ApiResponse<List<LeaveBalanceResponse>>> getMyBalances(
            @RequestParam(required = false) Integer year,
            @AuthenticationPrincipal CustomUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Leave balances retrieved successfully",
                leaveService.getMyLeaveBalances(principal.getUserId(), year)
        ));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "List all leave requests with optional status filter (ADMIN or HR)")
    public ResponseEntity<ApiResponse<PageResponse<LeaveRequestResponse>>> getAllLeaves(
            @RequestParam(required = false) LeaveStatus status,
            @ParameterObject
            @PageableDefault(size = 20, sort = "appliedAt", direction = Sort.Direction.DESC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Leave requests retrieved successfully",
                leaveService.getAllLeaveRequests(status, pageable)
        ));
    }

    @GetMapping("/pending")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "View all pending leave requests (ADMIN or HR)")
    public ResponseEntity<ApiResponse<PageResponse<LeaveRequestResponse>>> getPendingLeaves(
            @ParameterObject
            @PageableDefault(size = 20, sort = "appliedAt", direction = Sort.Direction.ASC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Pending leave requests retrieved successfully",
                leaveService.getPendingRequests(pageable)
        ));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get leave request by ID (owner, ADMIN, or HR)")
    public ResponseEntity<ApiResponse<LeaveRequestResponse>> getLeaveById(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Leave request retrieved successfully",
                leaveService.getLeaveRequestById(id, principal)
        ));
    }

    @PatchMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Approve a pending leave request and deduct balance transactionally (ADMIN or HR)")
    public ResponseEntity<ApiResponse<LeaveRequestResponse>> approveLeave(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) LeaveReviewRequest review,
            @AuthenticationPrincipal CustomUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Leave request approved successfully",
                leaveService.approveLeave(id, principal.getUserId(), review)
        ));
    }

    @PatchMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Reject a pending leave request (ADMIN or HR)")
    public ResponseEntity<ApiResponse<LeaveRequestResponse>> rejectLeave(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) LeaveReviewRequest review,
            @AuthenticationPrincipal CustomUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Leave request rejected successfully",
                leaveService.rejectLeave(id, principal.getUserId(), review)
        ));
    }

    @PatchMapping("/{id}/cancel")
    @Operation(summary = "Cancel own pending leave request")
    public ResponseEntity<ApiResponse<LeaveRequestResponse>> cancelLeave(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Leave request cancelled successfully",
                leaveService.cancelLeave(id, principal.getUserId())
        ));
    }

    @GetMapping("/balances")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "View leave balances for a specific employee (ADMIN or HR)")
    public ResponseEntity<ApiResponse<List<LeaveBalanceResponse>>> getEmployeeBalances(
            @RequestParam Long employeeId,
            @RequestParam(required = false) Integer year
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Employee leave balances retrieved successfully",
                leaveService.getEmployeeLeaveBalances(employeeId, year)
        ));
    }

    @PutMapping("/balances")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Allocate or update annual paid leave quota for an employee (ADMIN or HR)")
    public ResponseEntity<ApiResponse<LeaveBalanceResponse>> allocateBalance(
            @Valid @RequestBody AllocateLeaveBalanceRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Leave balance updated successfully",
                leaveService.allocateLeaveBalance(request)
        ));
    }
}

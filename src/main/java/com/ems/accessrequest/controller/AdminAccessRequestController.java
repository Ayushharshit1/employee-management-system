package com.ems.accessrequest.controller;

import com.ems.accessrequest.dto.AccessRequestResponse;
import com.ems.accessrequest.dto.ApproveAccessRequestRequest;
import com.ems.accessrequest.dto.ApproveAccessRequestResponse;
import com.ems.accessrequest.dto.RejectAccessRequestRequest;
import com.ems.accessrequest.service.AccessRequestService;
import com.ems.common.ApiResponse;
import com.ems.common.PageResponse;
import com.ems.enums.AccessRequestStatus;
import com.ems.security.CustomUserDetails;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/access-requests")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
@Tag(name = "Admin Access Requests", description = "Admin-only review, approval, and rejection of onboarding requests")
public class AdminAccessRequestController {

    private final AccessRequestService accessRequestService;

    @GetMapping
    @Operation(summary = "List submitted access requests, optionally filtered by status (ADMIN only)")
    public ResponseEntity<ApiResponse<PageResponse<AccessRequestResponse>>> listRequests(
            @RequestParam(required = false) AccessRequestStatus status,
            @ParameterObject @PageableDefault(size = 20) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Access requests retrieved successfully",
                accessRequestService.listRequests(status, pageable)
        ));
    }

    @GetMapping("/{id}")
    @Operation(summary = "View single access request details (ADMIN only)")
    public ResponseEntity<ApiResponse<AccessRequestResponse>> getRequest(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Access request retrieved successfully",
                accessRequestService.getRequest(id)
        ));
    }

    @PostMapping("/{id}/approve")
    @Operation(summary = "Approve an access request with explicit role assignment and issue a single-use setup token (ADMIN only)")
    public ResponseEntity<ApiResponse<ApproveAccessRequestResponse>> approveRequest(
            @PathVariable Long id,
            @Valid @RequestBody ApproveAccessRequestRequest request,
            @AuthenticationPrincipal CustomUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Access request approved and single-use invitation generated",
                accessRequestService.approveRequest(id, request, principal.getUserId())
        ));
    }

    @PostMapping("/{id}/reject")
    @Operation(summary = "Reject a pending access request and record reviewer decision (ADMIN only)")
    public ResponseEntity<ApiResponse<AccessRequestResponse>> rejectRequest(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) RejectAccessRequestRequest request,
            @AuthenticationPrincipal CustomUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Access request rejected",
                accessRequestService.rejectRequest(id, request, principal.getUserId())
        ));
    }
}

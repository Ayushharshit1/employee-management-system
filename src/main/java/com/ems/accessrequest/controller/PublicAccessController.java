package com.ems.accessrequest.controller;

import com.ems.accessrequest.dto.AcceptInvitationRequest;
import com.ems.accessrequest.dto.InvitationValidationResponse;
import com.ems.accessrequest.dto.PublicAccessRequestAckResponse;
import com.ems.accessrequest.dto.PublicAccessRequestCreateRequest;
import com.ems.accessrequest.service.AccessRequestService;
import com.ems.accessrequest.service.InvitationService;
import com.ems.common.ApiResponse;
import com.ems.security.TrustedProxyClientIpResolver;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public")
@RequiredArgsConstructor
@Tag(name = "Public Access & Onboarding", description = "Public access request submission and single-use invitation activation")
public class PublicAccessController {

    private final AccessRequestService accessRequestService;
    private final InvitationService invitationService;
    private final TrustedProxyClientIpResolver clientIpResolver;

    @PostMapping("/access-requests")
    @Operation(summary = "Submit a public request for EMS access (never auto-creates accounts or reveals existing accounts)")
    public ResponseEntity<ApiResponse<PublicAccessRequestAckResponse>> submitAccessRequest(
            @Valid @RequestBody PublicAccessRequestCreateRequest request,
            HttpServletRequest httpRequest
    ) {
        String clientIp = clientIpResolver.resolveClientIp(httpRequest);
        PublicAccessRequestAckResponse response = accessRequestService.submitPublicRequest(request, clientIp);
        return ResponseEntity.status(HttpStatus.ACCEPTED)
                .body(ApiResponse.ok("Access request submitted", response));
    }

    @GetMapping("/invitations/validate")
    @Operation(summary = "Validate whether a single-use onboarding token is active and unused")
    public ResponseEntity<ApiResponse<InvitationValidationResponse>> validateInvitation(
            @RequestParam("token") String token
    ) {
        InvitationValidationResponse validation = invitationService.validateToken(token);
        return ResponseEntity.ok(ApiResponse.ok(validation.message(), validation));
    }

    @PostMapping("/invitations/accept")
    @Operation(summary = "Set password and activate an invited account using a single-use token (does not auto-login)")
    public ResponseEntity<ApiResponse<Void>> acceptInvitation(
            @Valid @RequestBody AcceptInvitationRequest request,
            HttpServletRequest httpRequest
    ) {
        invitationService.acceptInvitation(request, clientIpResolver.resolveClientIp(httpRequest));
        return ResponseEntity.ok(ApiResponse.ok(
                "Account activated successfully. Sign in with your email and new password."
        ));
    }
}

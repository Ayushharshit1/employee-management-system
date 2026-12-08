package com.ems.auth.controller;

import com.ems.auth.dto.AuthResponse;
import com.ems.auth.dto.ChangePasswordRequest;
import com.ems.auth.dto.LoginRequest;
import com.ems.auth.dto.RefreshTokenRequest;
import com.ems.auth.dto.UserSummaryDto;
import com.ems.auth.service.AuthService;
import com.ems.common.ApiResponse;
import com.ems.security.CustomUserDetails;
import com.ems.security.TrustedProxyClientIpResolver;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication", description = "Login, refresh token rotation, logout, and current session info")
public class AuthController {

    private final AuthService authService;
    private final TrustedProxyClientIpResolver clientIpResolver;

    @PostMapping("/login")
    @Operation(summary = "Authenticate user and issue JWT access + refresh tokens")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest
    ) {
        String clientIp = clientIpResolver.resolveClientIp(httpRequest);
        String userAgent = clientIpResolver.resolveUserAgent(httpRequest);
        return ResponseEntity.ok(ApiResponse.ok("Login successful", authService.login(request, clientIp, userAgent)));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Rotate refresh token and issue a new JWT access token")
    public ResponseEntity<ApiResponse<AuthResponse>> refresh(@Valid @RequestBody RefreshTokenRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Token refreshed successfully", authService.refresh(request)));
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke refresh tokens and invalidate active access tokens")
    public ResponseEntity<ApiResponse<Void>> logout(@AuthenticationPrincipal CustomUserDetails principal) {
        authService.logout(principal.getUserId());
        return ResponseEntity.ok(ApiResponse.ok("Logged out successfully"));
    }

    @PostMapping("/change-password")
    @Operation(summary = "Change authenticated user's password and invalidate prior sessions")
    public ResponseEntity<ApiResponse<AuthResponse>> changePassword(
            @AuthenticationPrincipal CustomUserDetails principal,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        AuthResponse rotated = authService.changePassword(principal.getUserId(), request);
        return ResponseEntity.ok(ApiResponse.ok("Password updated successfully", rotated));
    }

    @GetMapping("/me")
    @Operation(summary = "Get currently authenticated user summary")
    public ResponseEntity<ApiResponse<UserSummaryDto>> me(@AuthenticationPrincipal CustomUserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok("Authenticated user retrieved", authService.getCurrentUser(principal.getUserId())));
    }
}

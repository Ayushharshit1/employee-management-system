package com.ems.auth.service;

import com.ems.audit.service.AuditService;
import com.ems.auth.dto.AuthResponse;
import com.ems.auth.dto.ChangePasswordRequest;
import com.ems.auth.dto.LoginRequest;
import com.ems.auth.dto.RefreshTokenRequest;
import com.ems.auth.dto.UserSummaryDto;
import com.ems.config.AppProperties;
import com.ems.enums.AuditAction;
import com.ems.exception.BusinessRuleException;
import com.ems.exception.ResourceNotFoundException;
import com.ems.notification.dto.LoginNotificationEvent;
import com.ems.notification.service.LoginNotificationService;
import com.ems.security.JwtService;
import com.ems.security.RequestCorrelationFilter;
import com.ems.user.entity.User;
import com.ems.user.mapper.UserMapper;
import com.ems.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.MDC;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;
    private final UserMapper userMapper;
    private final AppProperties appProperties;
    private final AuditService auditService;
    private final PasswordEncoder passwordEncoder;
    private final LoginNotificationService loginNotificationService;

    @Transactional
    public AuthResponse login(LoginRequest request) {
        return login(request, "unknown", "unknown");
    }

    @Transactional
    public AuthResponse login(LoginRequest request, String clientIp, String userAgent) {
        String normalizedEmail = request.email().trim().toLowerCase();
        String safeIp = clientIp != null ? clientIp : "unknown";
        String safeAgent = userAgent != null ? userAgent : "unknown";

        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
            );
        } catch (AuthenticationException ex) {
            String reason = (ex instanceof DisabledException) ? "Account deactivated" : "Invalid credentials";
            auditService.recordInNewTransaction(
                    null,
                    normalizedEmail,
                    AuditAction.USER_LOGIN_FAILURE,
                    "USER",
                    normalizedEmail,
                    "Failed login attempt (" + reason + ")",
                    buildAuthMetadata(safeIp, safeAgent, "FAILURE", reason)
            );
            throw ex;
        }

        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Instant now = Instant.now();
        user.setLastLoginAt(now);
        userRepository.save(user);

        String accessToken = jwtService.generateAccessToken(user);
        String refreshToken = refreshTokenService.issueRefreshToken(user);

        auditService.record(
                user.getId(),
                user.getEmail(),
                AuditAction.USER_LOGIN_SUCCESS,
                "USER",
                user.getId(),
                "Successful login",
                buildAuthMetadata(safeIp, safeAgent, "SUCCESS", null)
        );

        Set<String> roleNames = user.getRoles().stream()
                .map(role -> role.getName().name())
                .collect(Collectors.toSet());
        loginNotificationService.notifyLoginSuccess(new LoginNotificationEvent(
                user.getId(),
                user.getEmail(),
                roleNames,
                now,
                safeIp,
                safeAgent,
                MDC.get(RequestCorrelationFilter.CORRELATION_MDC_KEY)
        ));

        return buildAuthResponse(user, accessToken, refreshToken);
    }

    @Transactional
    public AuthResponse refresh(RefreshTokenRequest request) {
        RefreshTokenService.RotationResult rotated = refreshTokenService.rotateRefreshToken(request.refreshToken());
        User user = rotated.user();
        String newAccessToken = jwtService.generateAccessToken(user);
        return buildAuthResponse(user, newAccessToken, rotated.newRawToken());
    }

    @Transactional
    public void logout(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        refreshTokenService.revokeAllForUser(userId);
        // Bumping tokenVersion immediately invalidates currently active access tokens.
        user.setTokenVersion(user.getTokenVersion() + 1);
        userRepository.save(user);
        auditService.record(user.getId(), user.getEmail(), AuditAction.USER_LOGOUT, "USER", user.getId(), "User logged out");
    }

    /**
     * Rotates the authenticated user's password after verifying their current password,
     * invalidates all prior JWT/refresh sessions, and issues fresh tokens for this session.
     */
    @Transactional
    public AuthResponse changePassword(Long userId, ChangePasswordRequest request) {
        User user = userRepository.findWithRolesById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadCredentialsException("Current password is incorrect");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new BusinessRuleException("New password must differ from current password");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setTokenVersion(user.getTokenVersion() + 1);
        User saved = userRepository.save(user);

        refreshTokenService.revokeAllForUser(userId);
        auditService.record(
                saved.getId(),
                saved.getEmail(),
                AuditAction.USER_UPDATED,
                "USER",
                saved.getId(),
                "Password rotated and prior sessions revoked"
        );

        String newAccessToken = jwtService.generateAccessToken(saved);
        String newRefreshToken = refreshTokenService.issueRefreshToken(saved);
        return buildAuthResponse(saved, newAccessToken, newRefreshToken);
    }

    @Transactional(readOnly = true)
    public UserSummaryDto getCurrentUser(Long userId) {
        User user = userRepository.findWithRolesById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return userMapper.toSummary(user);
    }

    private AuthResponse buildAuthResponse(User user, String accessToken, String refreshToken) {
        long expiresInSeconds = appProperties.getJwt().getAccessTokenExpirationMs() / 1000;
        return new AuthResponse(
                accessToken,
                refreshToken,
                "Bearer",
                expiresInSeconds,
                userMapper.toSummary(user)
        );
    }

    private String buildAuthMetadata(String ip, String userAgent, String outcome, String reason) {
        StringBuilder sb = new StringBuilder("{\"ip\":\"")
                .append(escapeJson(ip))
                .append("\",\"userAgent\":\"")
                .append(escapeJson(userAgent))
                .append("\",\"outcome\":\"")
                .append(escapeJson(outcome))
                .append("\"");
        if (reason != null) {
            sb.append(",\"reason\":\"").append(escapeJson(reason)).append("\"");
        }
        sb.append("}");
        return sb.toString();
    }

    private String escapeJson(String value) {
        if (value == null) {
            return "";
        }
        return value
                .replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replaceAll("[\\r\\n\\t]+", " ");
    }
}

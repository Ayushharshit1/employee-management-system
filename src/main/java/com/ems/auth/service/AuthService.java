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
import com.ems.security.JwtService;
import com.ems.user.entity.User;
import com.ems.user.mapper.UserMapper;
import com.ems.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
        );

        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        String accessToken = jwtService.generateAccessToken(user);
        String refreshToken = refreshTokenService.issueRefreshToken(user);
        auditService.record(user.getId(), user.getEmail(), AuditAction.USER_LOGIN, "USER", user.getId(), "Successful login");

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
}

package com.ems.unit;

import com.ems.audit.service.AuditService;
import com.ems.auth.dto.AuthResponse;
import com.ems.auth.dto.ChangePasswordRequest;
import com.ems.auth.dto.LoginRequest;
import com.ems.auth.dto.RefreshTokenRequest;
import com.ems.auth.dto.UserSummaryDto;
import com.ems.auth.service.AuthService;
import com.ems.auth.service.RefreshTokenService;
import com.ems.config.AppProperties;
import com.ems.enums.RoleName;
import com.ems.exception.BusinessRuleException;
import com.ems.notification.service.LoginNotificationService;
import com.ems.security.JwtService;
import com.ems.user.entity.Role;
import com.ems.user.entity.User;
import com.ems.user.mapper.UserMapper;
import com.ems.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private UserRepository userRepository;

    @Mock
    private JwtService jwtService;

    @Mock
    private RefreshTokenService refreshTokenService;

    @Mock
    private AuditService auditService;

    @Mock
    private LoginNotificationService loginNotificationService;

    private AuthService authService;

    private PasswordEncoder passwordEncoder;

    private User activeUser;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        AppProperties appProperties = new AppProperties();
        appProperties.getJwt().setAccessTokenExpirationMs(900_000L);
        authService = new AuthService(
                authenticationManager,
                userRepository,
                jwtService,
                refreshTokenService,
                new UserMapper(),
                appProperties,
                auditService,
                passwordEncoder,
                loginNotificationService
        );

        activeUser = new User();
        activeUser.setId(1L);
        activeUser.setEmail("admin@ems.local");
        activeUser.setPasswordHash(passwordEncoder.encode("OldPass123!"));
        activeUser.setActive(true);
        activeUser.setTokenVersion(0);
        activeUser.setRoles(Set.of(new Role(RoleName.ROLE_ADMIN)));
    }

    @Test
    void loginReturnsAccessAndRefreshTokensWhenCredentialsValid() {
        when(userRepository.findByEmailIgnoreCase("admin@ems.local")).thenReturn(Optional.of(activeUser));
        when(jwtService.generateAccessToken(activeUser)).thenReturn("jwt-access-token");
        when(refreshTokenService.issueRefreshToken(activeUser)).thenReturn("opaque-refresh-token");

        AuthResponse response = authService.login(new LoginRequest("  ADMIN@ems.local ", "secret123"));

        verify(authenticationManager).authenticate(any(UsernamePasswordAuthenticationToken.class));
        assertThat(response.accessToken()).isEqualTo("jwt-access-token");
        assertThat(response.refreshToken()).isEqualTo("opaque-refresh-token");
        assertThat(response.tokenType()).isEqualTo("Bearer");
        assertThat(response.expiresInSeconds()).isEqualTo(900L);
        assertThat(response.user()).isEqualTo(new UserSummaryDto(1L, "admin@ems.local", true, Set.of("ROLE_ADMIN")));
    }

    @Test
    void loginPropagatesBadCredentialsWhenAuthenticationFails() {
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("Bad credentials"));

        assertThatThrownBy(() -> authService.login(new LoginRequest("admin@ems.local", "wrong")))
                .isInstanceOf(BadCredentialsException.class);
    }

    @Test
    void refreshRotatesTokenAndIssuesNewJwt() {
        when(refreshTokenService.rotateRefreshToken("old-refresh"))
                .thenReturn(new RefreshTokenService.RotationResult(activeUser, "new-refresh"));
        when(jwtService.generateAccessToken(activeUser)).thenReturn("new-jwt");

        AuthResponse response = authService.refresh(new RefreshTokenRequest("old-refresh"));

        assertThat(response.accessToken()).isEqualTo("new-jwt");
        assertThat(response.refreshToken()).isEqualTo("new-refresh");
    }

    @Test
    void logoutRevokesRefreshTokensAndIncrementsTokenVersion() {
        when(userRepository.findById(1L)).thenReturn(Optional.of(activeUser));

        authService.logout(1L);

        verify(refreshTokenService).revokeAllForUser(1L);
        assertThat(activeUser.getTokenVersion()).isEqualTo(1);
        verify(userRepository).save(activeUser);
    }

    @Test
    void changePasswordVerifiesCurrentPasswordRevokesSessionsAndIssuesFreshTokens() {
        when(userRepository.findWithRolesById(1L)).thenReturn(Optional.of(activeUser));
        when(userRepository.save(activeUser)).thenReturn(activeUser);
        when(jwtService.generateAccessToken(activeUser)).thenReturn("fresh-jwt");
        when(refreshTokenService.issueRefreshToken(activeUser)).thenReturn("fresh-refresh");

        AuthResponse response = authService.changePassword(1L, new ChangePasswordRequest("OldPass123!", "NewStrongPass456!"));

        assertThat(passwordEncoder.matches("NewStrongPass456!", activeUser.getPasswordHash())).isTrue();
        assertThat(activeUser.getTokenVersion()).isEqualTo(1);
        verify(refreshTokenService).revokeAllForUser(1L);
        assertThat(response.accessToken()).isEqualTo("fresh-jwt");
        assertThat(response.refreshToken()).isEqualTo("fresh-refresh");
    }

    @Test
    void changePasswordRejectsIncorrectCurrentPasswordAndSamePassword() {
        when(userRepository.findWithRolesById(1L)).thenReturn(Optional.of(activeUser));

        assertThatThrownBy(() -> authService.changePassword(1L, new ChangePasswordRequest("WrongPass!", "NewStrongPass456!")))
                .isInstanceOf(BadCredentialsException.class);

        assertThatThrownBy(() -> authService.changePassword(1L, new ChangePasswordRequest("OldPass123!", "OldPass123!")))
                .isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void failedLoginRecordsAuditInNewTransactionWithoutIssuingTokens() {
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("Bad credentials"));

        assertThatThrownBy(() -> authService.login(
                new LoginRequest("  Intruder@Example.com ", "wrongpass"),
                "198.51.100.44",
                "JUnit-Browser"
        )).isInstanceOf(BadCredentialsException.class);

        verify(auditService).recordInNewTransaction(
                org.mockito.ArgumentMatchers.isNull(),
                org.mockito.ArgumentMatchers.eq("intruder@example.com"),
                org.mockito.ArgumentMatchers.eq(com.ems.enums.AuditAction.USER_LOGIN_FAILURE),
                org.mockito.ArgumentMatchers.eq("USER"),
                org.mockito.ArgumentMatchers.eq("intruder@example.com"),
                org.mockito.ArgumentMatchers.contains("Invalid credentials"),
                org.mockito.ArgumentMatchers.contains("198.51.100.44")
        );
        verify(loginNotificationService, org.mockito.Mockito.never()).notifyLoginSuccess(any());
    }
}

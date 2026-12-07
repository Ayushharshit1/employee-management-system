package com.ems.unit;

import com.ems.auth.entity.RefreshToken;
import com.ems.auth.repository.RefreshTokenRepository;
import com.ems.auth.service.RefreshTokenService;
import com.ems.config.AppProperties;
import com.ems.exception.UnauthorizedException;
import com.ems.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RefreshTokenServiceTest {

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    private RefreshTokenService refreshTokenService;
    private User user;

    @BeforeEach
    void setUp() {
        AppProperties props = new AppProperties();
        props.getJwt().setRefreshTokenExpirationMs(604_800_000L);
        refreshTokenService = new RefreshTokenService(refreshTokenRepository, props);

        user = new User();
        user.setId(5L);
        user.setEmail("emp@ems.local");
        user.setActive(true);
    }

    @Test
    void issueRefreshTokenStoresSha256HashNotRawToken() {
        String raw = refreshTokenService.issueRefreshToken(user);

        ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository).save(captor.capture());

        RefreshToken saved = captor.getValue();
        assertThat(raw).isNotBlank();
        assertThat(saved.getTokenHash()).hasSize(64);
        assertThat(saved.getTokenHash()).isNotEqualTo(raw);
        assertThat(saved.isRevoked()).isFalse();
    }

    @Test
    void replayOfRevokedTokenRevokesAllActiveUserTokens() {
        RefreshToken revoked = new RefreshToken();
        revoked.setUser(user);
        revoked.setRevoked(true);
        revoked.setExpiresAt(Instant.now().plusSeconds(3600));

        when(refreshTokenRepository.findByTokenHash(any())).thenReturn(Optional.of(revoked));

        assertThatThrownBy(() -> refreshTokenService.rotateRefreshToken("replayed-raw-token"))
                .isInstanceOf(UnauthorizedException.class);

        verify(refreshTokenRepository).revokeAllActiveTokensByUserId(5L);
    }

    @Test
    void expiredRefreshTokenIsRejectedAndMarkedRevoked() {
        RefreshToken expired = new RefreshToken();
        expired.setUser(user);
        expired.setRevoked(false);
        expired.setExpiresAt(Instant.now().minusSeconds(60));

        when(refreshTokenRepository.findByTokenHash(any())).thenReturn(Optional.of(expired));

        assertThatThrownBy(() -> refreshTokenService.rotateRefreshToken("expired-raw-token"))
                .isInstanceOf(UnauthorizedException.class)
                .hasMessageContaining("expired");

        assertThat(expired.isRevoked()).isTrue();
        verify(refreshTokenRepository).save(expired);
    }
}

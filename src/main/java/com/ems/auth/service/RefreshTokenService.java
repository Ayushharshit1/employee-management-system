package com.ems.auth.service;

import com.ems.auth.entity.RefreshToken;
import com.ems.auth.repository.RefreshTokenRepository;
import com.ems.config.AppProperties;
import com.ems.exception.UnauthorizedException;
import com.ems.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

/**
 * Issues, hashes, rotates, and revokes opaque refresh tokens backed by MySQL.
 */
@Service
@RequiredArgsConstructor
public class RefreshTokenService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final RefreshTokenRepository refreshTokenRepository;
    private final AppProperties appProperties;

    public record RotationResult(User user, String newRawToken) {
    }

    @Transactional
    public String issueRefreshToken(User user) {
        String rawToken = generateOpaqueToken();
        RefreshToken token = new RefreshToken();
        token.setUser(user);
        token.setTokenHash(sha256Hex(rawToken));
        token.setExpiresAt(Instant.now().plusMillis(appProperties.getJwt().getRefreshTokenExpirationMs()));
        token.setRevoked(false);
        refreshTokenRepository.save(token);
        return rawToken;
    }

    @Transactional
    public RotationResult rotateRefreshToken(String rawToken) {
        String hash = sha256Hex(rawToken);
        RefreshToken existing = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new UnauthorizedException("Invalid refresh token"));

        User user = existing.getUser();
        if (existing.isRevoked()) {
            // Replay of an already-rotated token indicates potential theft; revoke all active sessions.
            refreshTokenRepository.revokeAllActiveTokensByUserId(user.getId());
            throw new UnauthorizedException("Refresh token has already been revoked");
        }

        if (existing.getExpiresAt().isBefore(Instant.now())) {
            existing.setRevoked(true);
            refreshTokenRepository.save(existing);
            throw new UnauthorizedException("Refresh token has expired");
        }

        if (!user.isActive()) {
            throw new UnauthorizedException("Account is deactivated");
        }

        existing.setRevoked(true);
        refreshTokenRepository.save(existing);

        String replacement = issueRefreshToken(user);
        return new RotationResult(user, replacement);
    }

    @Transactional
    public void revokeAllForUser(Long userId) {
        refreshTokenRepository.revokeAllActiveTokensByUserId(userId);
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[48];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }
}

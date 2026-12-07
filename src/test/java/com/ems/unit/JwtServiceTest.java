package com.ems.unit;

import com.ems.config.AppProperties;
import com.ems.enums.RoleName;
import com.ems.security.JwtService;
import com.ems.user.entity.Role;
import com.ems.user.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    @Test
    void generatesAndParsesClaimsAccurately() {
        JwtService jwtService = createJwtService(
                "super-secure-test-secret-key-at-least-32-chars", 60_000L
        );

        User user = new User();
        user.setId(42L);
        user.setEmail("test@ems.local");
        user.setTokenVersion(3);
        user.setRoles(Set.of(new Role(RoleName.ROLE_HR)));

        String token = jwtService.generateAccessToken(user);
        Claims claims = jwtService.parseClaims(token);

        assertThat(claims.getSubject()).isEqualTo("test@ems.local");
        assertThat(claims.get("uid", Long.class)).isEqualTo(42L);
        assertThat(claims.get("tv", Integer.class)).isEqualTo(3);
    }

    @Test
    void rejectsTamperedTokenAndExpiredToken() {
        JwtService jwtService = createJwtService(
                "super-secure-test-secret-key-at-least-32-chars", 60_000L
        );
        JwtService otherSecretService = createJwtService(
                "another-completely-different-32-byte-secret-key", 60_000L
        );

        User user = new User();
        user.setId(1L);
        user.setEmail("user@ems.local");
        user.setRoles(Set.of(new Role(RoleName.ROLE_EMPLOYEE)));

        String token = jwtService.generateAccessToken(user);
        assertThatThrownBy(() -> otherSecretService.parseClaims(token))
                .isInstanceOf(JwtException.class);

        // Negative expiration creates an already-expired token
        JwtService expiredJwtService = createJwtService(
                "super-secure-test-secret-key-at-least-32-chars", -1_000L
        );
        String expiredToken = expiredJwtService.generateAccessToken(user);
        assertThatThrownBy(() -> jwtService.parseClaims(expiredToken))
                .isInstanceOf(ExpiredJwtException.class);
    }

    @Test
    void failsFastWhenSecretTooShort() {
        AppProperties props = new AppProperties();
        props.getJwt().setSecret("too-short");
        JwtService service = new JwtService(props);

        assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(service, "init"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("32 bytes");
    }

    private JwtService createJwtService(String secret, long expirationMs) {
        AppProperties props = new AppProperties();
        props.getJwt().setSecret(secret);
        props.getJwt().setAccessTokenExpirationMs(expirationMs);
        JwtService service = new JwtService(props);
        ReflectionTestUtils.invokeMethod(service, "init");
        return service;
    }
}

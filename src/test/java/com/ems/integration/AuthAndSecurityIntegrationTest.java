package com.ems.integration;

import com.ems.auth.dto.ChangePasswordRequest;
import com.ems.auth.dto.LoginRequest;
import com.ems.auth.dto.RefreshTokenRequest;
import com.ems.enums.RoleName;
import com.ems.user.dto.CreateUserRequest;
import com.ems.user.dto.UpdateUserStatusRequest;
import com.ems.user.entity.User;
import com.fasterxml.jackson.databind.JsonNode;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AuthAndSecurityIntegrationTest extends AbstractIntegrationTest {

    private User adminUser;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    @BeforeEach
    void setUp() {
        resetDatabase();
        adminUser = createUser("admin@ems.local", "AdminPass123!", RoleName.ROLE_ADMIN);
    }

    @Test
    void unauthenticatedAndTamperedTokensReturn401Json() throws Exception {
        mockMvc.perform(get("/api/v1/users"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));
    }

    @Test
    void invalidLoginReturns401() throws Exception {
        LoginRequest request = new LoginRequest("admin@ems.local", "WrongPassword!");

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("INVALID_CREDENTIALS"));
    }

    @Test
    void adminCreatesEmployeeAndEnforcesRoleBasedAccess() throws Exception {
        JsonNode adminAuth = login("admin@ems.local", "AdminPass123!");
        String adminToken = adminAuth.get("accessToken").asText();

        CreateUserRequest createEmployee = new CreateUserRequest(
                "emp1@ems.local",
                "EmpPass123!",
                Set.of(RoleName.ROLE_EMPLOYEE),
                true
        );

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createEmployee)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.email").value("emp1@ems.local"));

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createEmployee)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("DUPLICATE_RESOURCE"));

        JsonNode empAuth = login("emp1@ems.local", "EmpPass123!");
        String empToken = empAuth.get("accessToken").asText();

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("emp1@ems.local"));

        mockMvc.perform(get("/api/v1/users")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FORBIDDEN"));
    }

    @Test
    void refreshTokenRotatesAndRejectsReplay() throws Exception {
        JsonNode auth = login("admin@ems.local", "AdminPass123!");
        String initialRefresh = auth.get("refreshToken").asText();

        MvcResult refreshResult = mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(initialRefresh))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.refreshToken").isNotEmpty())
                .andReturn();

        JsonNode rotatedData = objectMapper.readTree(refreshResult.getResponse().getContentAsString()).get("data");
        assertThat(rotatedData.get("refreshToken").asText()).isNotEqualTo(initialRefresh);

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(initialRefresh))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));
    }

    @Test
    void logoutImmediatelyInvalidatesActiveAccessToken() throws Exception {
        JsonNode auth = login("admin@ems.local", "AdminPass123!");
        String accessToken = auth.get("accessToken").asText();

        mockMvc.perform(post("/api/v1/auth/logout")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void deactivatedUserIsBlockedFromUsingExistingTokenAndLoggingIn() throws Exception {
        JsonNode adminAuth = login("admin@ems.local", "AdminPass123!");
        String adminToken = adminAuth.get("accessToken").asText();

        MvcResult createResult = mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateUserRequest(
                                "hr1@ems.local", "HrPass123!", Set.of(RoleName.ROLE_HR), true))))
                .andExpect(status().isCreated())
                .andReturn();

        long hrUserId = objectMapper.readTree(createResult.getResponse().getContentAsString())
                .get("data").get("id").asLong();

        String hrToken = login("hr1@ems.local", "HrPass123!").get("accessToken").asText();

        mockMvc.perform(patch("/api/v1/users/" + hrUserId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateUserStatusRequest(false))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.active").value(false));

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("hr1@ems.local", "HrPass123!"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("ACCOUNT_DISABLED"));
    }

    @Test
    void expiredJwtAndInvalidRolePayloadAreRejected() throws Exception {
        String expiredToken = Jwts.builder()
                .subject(adminUser.getEmail())
                .claim("uid", adminUser.getId())
                .claim("roles", List.of("ROLE_ADMIN"))
                .claim("tv", adminUser.getTokenVersion())
                .issuedAt(Date.from(Instant.now().minusSeconds(120)))
                .expiration(Date.from(Instant.now().minusSeconds(60)))
                .signWith(Keys.hmacShaKeyFor(jwtSecret.getBytes(StandardCharsets.UTF_8)))
                .compact();

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + expiredToken))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("UNAUTHORIZED"));

        String adminToken = login("admin@ems.local", "AdminPass123!").get("accessToken").asText();
        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"badrole@ems.local\",\"password\":\"ValidPass123!\",\"roles\":[\"ROLE_UNKNOWN\"]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("BAD_REQUEST"));
    }

    @Test
    void changePasswordRotatesHashRevokesPriorSessionsAndAllowsNewLogin() throws Exception {
        JsonNode initialAuth = login("admin@ems.local", "AdminPass123!");
        String oldAccessToken = initialAuth.get("accessToken").asText();
        String oldRefreshToken = initialAuth.get("refreshToken").asText();

        mockMvc.perform(post("/api/v1/auth/change-password")
                        .header("Authorization", "Bearer " + oldAccessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ChangePasswordRequest("WrongPass!", "NewAdminPass789!"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("INVALID_CREDENTIALS"));

        MvcResult rotatedResult = mockMvc.perform(post("/api/v1/auth/change-password")
                        .header("Authorization", "Bearer " + oldAccessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ChangePasswordRequest("AdminPass123!", "NewAdminPass789!"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.refreshToken").isNotEmpty())
                .andReturn();

        JsonNode rotatedData = objectMapper.readTree(rotatedResult.getResponse().getContentAsString()).get("data");
        String newAccessToken = rotatedData.get("accessToken").asText();

        // Prior access & refresh tokens are immediately invalidated
        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + oldAccessToken))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(oldRefreshToken))))
                .andExpect(status().isUnauthorized());

        // New token works immediately and old password no longer logs in
        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + newAccessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("admin@ems.local"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("admin@ems.local", "AdminPass123!"))))
                .andExpect(status().isUnauthorized());

        login("admin@ems.local", "NewAdminPass789!");
    }

    private JsonNode login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, password))))
                .andExpect(status().isOk())
                .andReturn();

        return objectMapper.readTree(result.getResponse().getContentAsString()).get("data");
    }
}

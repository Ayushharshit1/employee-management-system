package com.ems.integration;

import com.ems.accessrequest.dto.AcceptInvitationRequest;
import com.ems.accessrequest.dto.ApproveAccessRequestRequest;
import com.ems.accessrequest.dto.PublicAccessRequestCreateRequest;
import com.ems.accessrequest.dto.RejectAccessRequestRequest;
import com.ems.accessrequest.entity.AccessRequest;
import com.ems.accessrequest.entity.UserInvitation;
import com.ems.accessrequest.service.InvitationService;
import com.ems.audit.entity.AuditLog;
import com.ems.auth.dto.LoginRequest;
import com.ems.enums.AccessRequestStatus;
import com.ems.enums.AuditAction;
import com.ems.enums.RoleName;
import com.ems.user.entity.User;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AccessAndMonitoringIntegrationTest extends AbstractIntegrationTest {

    private User adminUser;
    private User hrUser;
    private User employeeUser;

    @BeforeEach
    void setUp() {
        resetDatabase();
        adminUser = createUser("admin@ems.local", "AdminPass123!", RoleName.ROLE_ADMIN);
        hrUser = createUser("hr@ems.local", "HrPass123!", RoleName.ROLE_HR);
        employeeUser = createUser("emp@ems.local", "EmpPass123!", RoleName.ROLE_EMPLOYEE);
    }

    @Test
    void fullAccessRequestApprovalInvitationAndMonitoringFlow() throws Exception {
        // 1. Public visitor submits access request -> 202 generic non-enumerating response
        PublicAccessRequestCreateRequest publicReq = new PublicAccessRequestCreateRequest(
                "Taylor Candidate",
                "taylor@university.edu",
                "Engineering College",
                "Evaluating the EMS workforce workflows for project onboarding."
        );

        mockMvc.perform(post("/api/v1/public/access-requests")
                        .header("X-Request-Id", "req-public-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(publicReq)))
                .andExpect(status().isAccepted())
                .andExpect(header().string("X-Request-Id", "req-public-001"))
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.referenceStatus").value("RECEIVED"));

        // 2. Duplicate pending request and existing-user email return identical 202 response without creating duplicate rows
        mockMvc.perform(post("/api/v1/public/access-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(publicReq)))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.data.referenceStatus").value("RECEIVED"));

        mockMvc.perform(post("/api/v1/public/access-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new PublicAccessRequestCreateRequest(
                                "Existing HR",
                                "hr@ems.local",
                                "Org",
                                "Checking non-enumeration for existing user accounts."
                        ))))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.data.referenceStatus").value("RECEIVED"));

        List<AccessRequest> allRequests = accessRequestRepository.findAll();
        assertThat(allRequests).hasSize(1);
        AccessRequest pendingReq = allRequests.get(0);
        assertThat(pendingReq.getStatus()).isEqualTo(AccessRequestStatus.PENDING);

        // 3. HR and EMPLOYEE users are strictly blocked from admin access-request and monitoring APIs
        String hrToken = loginAndGetToken("hr@ems.local", "HrPass123!");
        String empToken = loginAndGetToken("emp@ems.local", "EmpPass123!");
        String adminToken = loginAndGetToken("admin@ems.local", "AdminPass123!");

        mockMvc.perform(get("/api/v1/admin/access-requests").header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/monitoring/summary").header("Authorization", "Bearer " + empToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/monitoring/login-activity").header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isForbidden());

        // 4. Admin lists pending requests and approves with explicit ROLE_EMPLOYEE assignment
        mockMvc.perform(get("/api/v1/admin/access-requests?status=PENDING")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].email").value("taylor@university.edu"));

        MvcResult approveRes = mockMvc.perform(post("/api/v1/admin/access-requests/" + pendingReq.getId() + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new ApproveAccessRequestRequest(RoleName.ROLE_EMPLOYEE, "Approved for onboarding")
                        )))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.request.status").value("APPROVED"))
                .andExpect(jsonPath("$.data.request.assignedRole").value("ROLE_EMPLOYEE"))
                .andExpect(jsonPath("$.data.invitationLink").isNotEmpty())
                .andReturn();

        JsonNode approveJson = objectMapper.readTree(approveRes.getResponse().getContentAsString());
        String inviteLink = approveJson.get("data").get("invitationLink").asText();
        String rawToken = inviteLink.substring(inviteLink.indexOf("token=") + 6);

        // Ensure raw token is NOT persisted in plaintext in user_invitations
        List<UserInvitation> invitations = userInvitationRepository.findAll();
        assertThat(invitations).hasSize(1);
        assertThat(invitations.get(0).getTokenHash()).isEqualTo(InvitationService.sha256Hex(rawToken));
        assertThat(invitations.get(0).getTokenHash()).isNotEqualTo(rawToken);

        // Invited user remains inactive until invitation acceptance
        User invitedAccount = userRepository.findByEmailIgnoreCase("taylor@university.edu").orElseThrow();
        assertThat(invitedAccount.isActive()).isFalse();

        // 5. Public invitation validation succeeds before accept, fails reuse after accept, and NEVER auto-logs in
        mockMvc.perform(get("/api/v1/public/invitations/validate").param("token", rawToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.valid").value(true))
                .andExpect(jsonPath("$.data.status").value("VALID"))
                .andExpect(jsonPath("$.data.maskedEmail").value("t***@university.edu"));

        mockMvc.perform(post("/api/v1/public/invitations/accept")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AcceptInvitationRequest(rawToken, "TaylorStrong!99"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").doesNotExist());

        // Token cannot be reused
        mockMvc.perform(post("/api/v1/public/invitations/accept")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AcceptInvitationRequest(rawToken, "AnotherPass!99"))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/public/invitations/validate").param("token", rawToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.valid").value(false))
                .andExpect(jsonPath("$.data.status").value("USED"));

        // 6. Newly activated user logs in -> lastLoginAt populated, and failed login records USER_LOGIN_FAILURE
        String invitedUserToken = loginAndGetToken("taylor@university.edu", "TaylorStrong!99");
        assertThat(invitedUserToken).isNotBlank();
        User activatedUser = userRepository.findByEmailIgnoreCase("taylor@university.edu").orElseThrow();
        assertThat(activatedUser.isActive()).isTrue();
        assertThat(activatedUser.getLastLoginAt()).isNotNull();

        mockMvc.perform(post("/api/v1/auth/login")
                        .header("X-Request-Id", "req-fail-login-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("taylor@university.edu", "WrongPassword!"))))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("X-Request-Id", "req-fail-login-1"));

        List<AuditLog> logs = auditLogRepository.findAll();
        assertThat(logs).anyMatch(l -> l.getAction() == AuditAction.ACCESS_REQUEST_SUBMITTED);
        assertThat(logs).anyMatch(l -> l.getAction() == AuditAction.ACCESS_REQUEST_APPROVED);
        assertThat(logs).anyMatch(l -> l.getAction() == AuditAction.INVITATION_SENT);
        assertThat(logs).anyMatch(l -> l.getAction() == AuditAction.INVITATION_ACCEPTED);
        assertThat(logs).anyMatch(l -> l.getAction() == AuditAction.USER_LOGIN_SUCCESS
                && "taylor@university.edu".equals(l.getActorEmail()));
        assertThat(logs).anyMatch(l -> l.getAction() == AuditAction.USER_LOGIN_FAILURE
                && "taylor@university.edu".equals(l.getActorEmail())
                && "req-fail-login-1".equals(l.getCorrelationId()));

        // 7. Admin Monitoring endpoints return accurate KPIs, filtered login/user activity, and per-user detail
        mockMvc.perform(get("/api/v1/admin/monitoring/summary")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalUsers").value(4))
                .andExpect(jsonPath("$.data.activeUsers").value(4))
                .andExpect(jsonPath("$.data.pendingAccessRequests").value(0))
                .andExpect(jsonPath("$.data.recentFailedLogins24h").value(1));

        mockMvc.perform(get("/api/v1/admin/monitoring/login-activity?email=taylor@university.edu&outcome=FAILURE")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].action").value("USER_LOGIN_FAILURE"));

        mockMvc.perform(get("/api/v1/admin/monitoring/users/" + activatedUser.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.email").value("taylor@university.edu"))
                .andExpect(jsonPath("$.data.user.lastLoginAt").isNotEmpty())
                .andExpect(jsonPath("$.data.recentActivity").isArray());

        // 8. Actuator health remains UP when optional SMTP MAIL_HOST is unconfigured
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void adminRejectionRecordsDecisionAndPreventsReApproval() throws Exception {
        PublicAccessRequestCreateRequest publicReq = new PublicAccessRequestCreateRequest(
                "Declined Visitor",
                "declined@external.org",
                "Unknown Org",
                "Testing administrative rejection decision persistence."
        );
        mockMvc.perform(post("/api/v1/public/access-requests")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(publicReq)))
                .andExpect(status().isAccepted());

        AccessRequest req = accessRequestRepository.findAll().get(0);
        String adminToken = loginAndGetToken("admin@ems.local", "AdminPass123!");

        mockMvc.perform(post("/api/v1/admin/access-requests/" + req.getId() + "/reject")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new RejectAccessRequestRequest("Internal compliance hold")
                        )))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REJECTED"))
                .andExpect(jsonPath("$.data.reviewedBy").value(adminUser.getId()))
                .andExpect(jsonPath("$.data.reviewerNotes").value("Internal compliance hold"));

        assertThat(userRepository.existsByEmailIgnoreCase("declined@external.org")).isFalse();

        mockMvc.perform(post("/api/v1/admin/access-requests/" + req.getId() + "/approve")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new ApproveAccessRequestRequest(RoleName.ROLE_EMPLOYEE, "Should fail")
                        )))
                .andExpect(status().isBadRequest());
    }
}

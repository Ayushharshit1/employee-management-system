package com.ems.unit;

import com.ems.accessrequest.dto.AccessRequestResponse;
import com.ems.accessrequest.dto.ApproveAccessRequestRequest;
import com.ems.accessrequest.dto.ApproveAccessRequestResponse;
import com.ems.accessrequest.dto.PublicAccessRequestAckResponse;
import com.ems.accessrequest.dto.PublicAccessRequestCreateRequest;
import com.ems.accessrequest.dto.RejectAccessRequestRequest;
import com.ems.accessrequest.entity.AccessRequest;
import com.ems.accessrequest.entity.UserInvitation;
import com.ems.accessrequest.repository.AccessRequestRepository;
import com.ems.accessrequest.service.AccessRequestService;
import com.ems.accessrequest.service.InvitationService;
import com.ems.audit.service.AuditService;
import com.ems.enums.AccessRequestStatus;
import com.ems.enums.AuditAction;
import com.ems.enums.RoleName;
import com.ems.exception.BusinessRuleException;
import com.ems.notification.service.LoginNotificationService;
import com.ems.user.entity.Role;
import com.ems.user.entity.User;
import com.ems.user.repository.RoleRepository;
import com.ems.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AccessRequestServiceTest {

    @Mock
    private AccessRequestRepository accessRequestRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private InvitationService invitationService;

    @Mock
    private AuditService auditService;

    @Mock
    private LoginNotificationService loginNotificationService;

    private PasswordEncoder passwordEncoder;
    private AccessRequestService service;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        service = new AccessRequestService(
                accessRequestRepository,
                userRepository,
                roleRepository,
                passwordEncoder,
                invitationService,
                auditService,
                loginNotificationService
        );
    }

    @Test
    void submitPublicRequestStoresPendingRequestSanitizedAndDispatchesNotification() {
        when(userRepository.existsByEmailIgnoreCase("visitor@org.com")).thenReturn(false);
        when(accessRequestRepository.existsByEmailIgnoreCaseAndStatus("visitor@org.com", AccessRequestStatus.PENDING))
                .thenReturn(false);
        when(accessRequestRepository.saveAndFlush(any(AccessRequest.class))).thenAnswer(inv -> {
            AccessRequest req = inv.getArgument(0);
            req.setId(101L);
            req.setCreatedAt(Instant.now());
            return req;
        });

        PublicAccessRequestAckResponse ack = service.submitPublicRequest(
                new PublicAccessRequestCreateRequest(
                        "  Ada\tLovelace ",
                        "  VISITOR@ORG.COM ",
                        " Analytical\nEngine Co ",
                        "Requesting HR portal review access for onboarding demo."
                ),
                "203.0.113.10"
        );

        assertThat(ack.referenceStatus()).isEqualTo("RECEIVED");
        ArgumentCaptor<AccessRequest> captor = ArgumentCaptor.forClass(AccessRequest.class);
        verify(accessRequestRepository).saveAndFlush(captor.capture());
        assertThat(captor.getValue().getFullName()).isEqualTo("Ada Lovelace");
        assertThat(captor.getValue().getEmail()).isEqualTo("visitor@org.com");
        assertThat(captor.getValue().getOrganization()).isEqualTo("Analytical Engine Co");
        assertThat(captor.getValue().getStatus()).isEqualTo(AccessRequestStatus.PENDING);
        assertThat(captor.getValue().getPendingEmailKey()).isEqualTo("visitor@org.com");

        verify(auditService).record(
                eq(null),
                eq("visitor@org.com"),
                eq(AuditAction.ACCESS_REQUEST_SUBMITTED),
                eq("ACCESS_REQUEST"),
                eq(101L),
                any(),
                any()
        );
        verify(loginNotificationService).notifyAccessRequestSubmitted(any());
    }

    @Test
    void submitPublicRequestSuppressesDuplicateAndExistingUserWithoutEnumeration() {
        when(userRepository.existsByEmailIgnoreCase("existing@ems.local")).thenReturn(true);

        PublicAccessRequestAckResponse ack = service.submitPublicRequest(
                new PublicAccessRequestCreateRequest(
                        "Existing User",
                        "existing@ems.local",
                        "EMS",
                        "Checking whether the public API reveals account existence."
                ),
                "203.0.113.20"
        );

        assertThat(ack.referenceStatus()).isEqualTo("RECEIVED");
        verify(accessRequestRepository, never()).saveAndFlush(any());
        verify(loginNotificationService, never()).notifyAccessRequestSubmitted(any());
    }

    @Test
    void approveRequestCreatesDisabledAccountAndIssuesHashedInvitation() {
        AccessRequest pending = new AccessRequest();
        pending.setId(55L);
        pending.setFullName("Grace Hopper");
        pending.setEmail("grace@navy.mil");
        pending.setReason("Evaluating system");
        pending.setStatus(AccessRequestStatus.PENDING);
        pending.setPendingEmailKey("grace@navy.mil");

        Role hrRole = new Role(RoleName.ROLE_HR);
        User admin = new User();
        admin.setId(1L);
        admin.setEmail("admin@ems.local");

        when(accessRequestRepository.findById(55L)).thenReturn(Optional.of(pending));
        when(roleRepository.findByName(RoleName.ROLE_HR)).thenReturn(Optional.of(hrRole));
        when(userRepository.findByEmailIgnoreCase("grace@navy.mil")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(77L);
            return u;
        });
        when(accessRequestRepository.save(any(AccessRequest.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findById(1L)).thenReturn(Optional.of(admin));

        UserInvitation invitation = new UserInvitation();
        invitation.setId(90L);
        invitation.setExpiresAt(Instant.now().plus(24, ChronoUnit.HOURS));
        when(invitationService.issueInvitation(any(User.class), eq(55L), eq(1L)))
                .thenReturn(new InvitationService.IssuedInvitation(
                        invitation,
                        "https://ems.example/accept-invitation?token=raw-secret-token"
                ));

        ApproveAccessRequestResponse res = service.approveRequest(
                55L,
                new ApproveAccessRequestRequest(RoleName.ROLE_HR, "Approved for HR access"),
                1L
        );

        assertThat(res.request().status()).isEqualTo(AccessRequestStatus.APPROVED);
        assertThat(res.request().assignedRole()).isEqualTo(RoleName.ROLE_HR);
        assertThat(res.provisionedUserId()).isEqualTo(77L);
        assertThat(res.invitationLink()).contains("/accept-invitation?token=");

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertThat(userCaptor.getValue().isActive()).isFalse();
        assertThat(userCaptor.getValue().getRoles()).containsExactly(hrRole);

        verify(auditService).recordCurrentActor(eq(AuditAction.ACCESS_REQUEST_APPROVED), eq("ACCESS_REQUEST"), eq(55L), any());
        verify(auditService).recordCurrentActor(eq(AuditAction.INVITATION_SENT), eq("USER"), eq(77L), any());
        verify(loginNotificationService).notifyInvitationIssued(any());
    }

    @Test
    void rejectRequestUpdatesStatusClearsPendingKeyAndBlocksDoubleReview() {
        AccessRequest pending = new AccessRequest();
        pending.setId(66L);
        pending.setEmail("rejected@org.com");
        pending.setStatus(AccessRequestStatus.PENDING);
        pending.setPendingEmailKey("rejected@org.com");

        when(accessRequestRepository.findById(66L)).thenReturn(Optional.of(pending));
        when(accessRequestRepository.save(any(AccessRequest.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.findById(1L)).thenReturn(Optional.empty());

        AccessRequestResponse rejected = service.rejectRequest(66L, new RejectAccessRequestRequest("Internal note"), 1L);
        assertThat(rejected.status()).isEqualTo(AccessRequestStatus.REJECTED);
        assertThat(rejected.reviewerNotes()).isEqualTo("Internal note");
        assertThat(pending.getPendingEmailKey()).isNull();

        assertThatThrownBy(() -> service.rejectRequest(66L, new RejectAccessRequestRequest("Again"), 1L))
                .isInstanceOf(BusinessRuleException.class);
    }
}

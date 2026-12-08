package com.ems.unit;

import com.ems.accessrequest.dto.AcceptInvitationRequest;
import com.ems.accessrequest.dto.InvitationValidationResponse;
import com.ems.accessrequest.entity.UserInvitation;
import com.ems.accessrequest.repository.UserInvitationRepository;
import com.ems.accessrequest.service.InvitationService;
import com.ems.audit.service.AuditService;
import com.ems.config.AppProperties;
import com.ems.enums.AuditAction;
import com.ems.exception.BusinessRuleException;
import com.ems.user.entity.User;
import com.ems.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class InvitationServiceTest {

    @Mock
    private UserInvitationRepository invitationRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private AuditService auditService;

    private PasswordEncoder passwordEncoder;
    private InvitationService invitationService;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        AppProperties properties = new AppProperties();
        properties.getNotifications().setAppBaseUrl("https://ems.test/");
        properties.getInvitations().setExpirationHours(24);
        invitationService = new InvitationService(
                invitationRepository,
                userRepository,
                passwordEncoder,
                auditService,
                properties
        );
    }

    @Test
    void issueInvitationStoresOnlySha256HashAndRevokesPriorUnusedInvites() {
        User user = new User();
        user.setId(42L);
        user.setEmail("alex@example.com");

        UserInvitation prior = new UserInvitation();
        prior.setId(1L);
        when(invitationRepository.findByUserIdAndUsedAtIsNullAndRevokedAtIsNull(42L)).thenReturn(List.of(prior));
        when(invitationRepository.save(any(UserInvitation.class))).thenAnswer(inv -> inv.getArgument(0));

        InvitationService.IssuedInvitation issued = invitationService.issueInvitation(user, 99L, 1L);

        assertThat(prior.getRevokedAt()).isNotNull();
        String rawToken = issued.inviteLink().substring(issued.inviteLink().indexOf("token=") + 6);
        assertThat(issued.inviteLink()).startsWith("https://ems.test/accept-invitation?token=");
        assertThat(issued.invitation().getTokenHash())
                .hasSize(64)
                .isEqualTo(InvitationService.sha256Hex(rawToken))
                .isNotEqualTo(rawToken);
    }

    @Test
    void validateTokenDistinguishesValidExpiredAndUsedTokens() {
        String rawToken = "valid-token-value";
        UserInvitation validInvite = new UserInvitation();
        validInvite.setEmail("alex@example.com");
        validInvite.setExpiresAt(Instant.now().plus(2, ChronoUnit.HOURS));
        when(invitationRepository.findByTokenHash(InvitationService.sha256Hex(rawToken))).thenReturn(Optional.of(validInvite));

        InvitationValidationResponse validRes = invitationService.validateToken(rawToken);
        assertThat(validRes.valid()).isTrue();
        assertThat(validRes.status()).isEqualTo("VALID");
        assertThat(validRes.maskedEmail()).isEqualTo("a***@example.com");

        validInvite.setUsedAt(Instant.now());
        InvitationValidationResponse usedRes = invitationService.validateToken(rawToken);
        assertThat(usedRes.valid()).isFalse();
        assertThat(usedRes.status()).isEqualTo("USED");

        validInvite.setUsedAt(null);
        validInvite.setExpiresAt(Instant.now().minus(1, ChronoUnit.MINUTES));
        InvitationValidationResponse expiredRes = invitationService.validateToken(rawToken);
        assertThat(expiredRes.valid()).isFalse();
        assertThat(expiredRes.status()).isEqualTo("EXPIRED");
    }

    @Test
    void acceptInvitationActivatesAccountAndPreventsTokenReuse() {
        String rawToken = "single-use-token";
        UserInvitation invite = new UserInvitation();
        invite.setUserId(88L);
        invite.setEmail("newuser@example.com");
        invite.setTokenHash(InvitationService.sha256Hex(rawToken));
        invite.setExpiresAt(Instant.now().plus(4, ChronoUnit.HOURS));

        User user = new User();
        user.setId(88L);
        user.setEmail("newuser@example.com");
        user.setActive(false);
        user.setTokenVersion(0);

        when(invitationRepository.findByTokenHash(invite.getTokenHash())).thenReturn(Optional.of(invite));
        when(userRepository.findWithRolesById(88L)).thenReturn(Optional.of(user));

        invitationService.acceptInvitation(new AcceptInvitationRequest(rawToken, "Str0ngPass!23"), "198.51.100.5");

        assertThat(user.isActive()).isTrue();
        assertThat(user.getTokenVersion()).isEqualTo(1);
        assertThat(passwordEncoder.matches("Str0ngPass!23", user.getPasswordHash())).isTrue();
        assertThat(invite.getUsedAt()).isNotNull();
        verify(auditService).record(
                eq(88L),
                eq("newuser@example.com"),
                eq(AuditAction.INVITATION_ACCEPTED),
                eq("USER"),
                eq(88L),
                any(),
                any()
        );

        assertThatThrownBy(() -> invitationService.acceptInvitation(
                new AcceptInvitationRequest(rawToken, "AnotherPass!23"), "198.51.100.5"
        )).isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("already been used");
    }
}

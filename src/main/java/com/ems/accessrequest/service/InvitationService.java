package com.ems.accessrequest.service;

import com.ems.accessrequest.dto.AcceptInvitationRequest;
import com.ems.accessrequest.dto.InvitationValidationResponse;
import com.ems.accessrequest.entity.UserInvitation;
import com.ems.accessrequest.repository.UserInvitationRepository;
import com.ems.audit.service.AuditService;
import com.ems.config.AppProperties;
import com.ems.enums.AuditAction;
import com.ems.exception.BusinessRuleException;
import com.ems.exception.ResourceNotFoundException;
import com.ems.user.entity.User;
import com.ems.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;

/**
 * Manages short-lived, single-use user invitations where only the SHA-256 hash of the token is persisted.
 */
@Service
@RequiredArgsConstructor
public class InvitationService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final int TOKEN_BYTE_LENGTH = 32;

    private final UserInvitationRepository invitationRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final AppProperties appProperties;

    @Transactional
    public IssuedInvitation issueInvitation(User user, Long accessRequestId, Long createdByUserId) {
        Instant now = Instant.now();

        List<UserInvitation> priorInvites = invitationRepository.findByUserIdAndUsedAtIsNullAndRevokedAtIsNull(user.getId());
        for (UserInvitation prior : priorInvites) {
            prior.setRevokedAt(now);
        }
        if (!priorInvites.isEmpty()) {
            invitationRepository.saveAll(priorInvites);
        }

        byte[] tokenBytes = new byte[TOKEN_BYTE_LENGTH];
        SECURE_RANDOM.nextBytes(tokenBytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(tokenBytes);
        String tokenHash = sha256Hex(rawToken);

        long expirationHours = Math.max(1L, appProperties.getInvitations().getExpirationHours());
        Instant expiresAt = now.plus(expirationHours, ChronoUnit.HOURS);

        UserInvitation invitation = new UserInvitation();
        invitation.setUserId(user.getId());
        invitation.setAccessRequestId(accessRequestId);
        invitation.setEmail(user.getEmail());
        invitation.setTokenHash(tokenHash);
        invitation.setExpiresAt(expiresAt);
        invitation.setCreatedBy(createdByUserId);
        UserInvitation saved = invitationRepository.save(invitation);

        String baseUrl = appProperties.getNotifications().getAppBaseUrl();
        String normalizedBase = (baseUrl != null ? baseUrl.replaceAll("/+$", "") : "http://localhost:3000");
        String inviteLink = normalizedBase + "/accept-invitation?token=" + rawToken;

        return new IssuedInvitation(saved, inviteLink);
    }

    @Transactional(readOnly = true)
    public InvitationValidationResponse validateToken(String rawToken) {
        if (!StringUtils.hasText(rawToken)) {
            return new InvitationValidationResponse(false, "INVALID", null, null, "This invitation link is invalid.");
        }
        String hash = sha256Hex(rawToken.trim());
        UserInvitation invitation = invitationRepository.findByTokenHash(hash).orElse(null);
        if (invitation == null || invitation.isRevoked()) {
            return new InvitationValidationResponse(false, "INVALID", null, null, "This invitation link is invalid or revoked.");
        }
        if (invitation.isUsed()) {
            return new InvitationValidationResponse(false, "USED", null, null, "This invitation link has already been used.");
        }
        Instant now = Instant.now();
        if (invitation.isExpired(now)) {
            return new InvitationValidationResponse(
                    false,
                    "EXPIRED",
                    null,
                    invitation.getExpiresAt(),
                    "This invitation link has expired. Ask an administrator to issue a new invitation."
            );
        }
        return new InvitationValidationResponse(
                true,
                "VALID",
                maskEmail(invitation.getEmail()),
                invitation.getExpiresAt(),
                "Invitation verified. Choose a password to activate your account."
        );
    }

    /**
     * Activates the invited account with the user's chosen password and burns the invitation token.
     * Deliberately does not issue JWT or refresh tokens so the user completes explicit sign-in on /login.
     */
    @Transactional
    public void acceptInvitation(AcceptInvitationRequest request, String clientIp) {
        String hash = sha256Hex(request.token().trim());
        UserInvitation invitation = invitationRepository.findByTokenHash(hash)
                .orElseThrow(() -> new BusinessRuleException("Invitation token is invalid"));

        Instant now = Instant.now();
        if (invitation.isRevoked()) {
            throw new BusinessRuleException("Invitation token has been revoked");
        }
        if (invitation.isUsed()) {
            throw new BusinessRuleException("Invitation token has already been used");
        }
        if (invitation.isExpired(now)) {
            throw new BusinessRuleException("Invitation token has expired");
        }

        User user = userRepository.findWithRolesById(invitation.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Invited user account not found"));

        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setActive(true);
        user.setTokenVersion(user.getTokenVersion() + 1);
        userRepository.save(user);

        invitation.setUsedAt(now);
        invitationRepository.save(invitation);

        auditService.record(
                user.getId(),
                user.getEmail(),
                AuditAction.INVITATION_ACCEPTED,
                "USER",
                user.getId(),
                "Account activated via single-use invitation",
                clientIp != null ? "{\"ip\":\"" + escapeJson(clientIp) + "\"}" : null
        );
    }

    public static String sha256Hex(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }

    private String maskEmail(String email) {
        if (!StringUtils.hasText(email) || !email.contains("@")) {
            return "***";
        }
        int atIndex = email.indexOf('@');
        String local = email.substring(0, atIndex);
        String domain = email.substring(atIndex);
        if (local.length() <= 1) {
            return "*" + domain;
        }
        return local.charAt(0) + "***" + domain;
    }

    private String escapeJson(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"").replaceAll("[\\r\\n\\t]+", " ");
    }

    public record IssuedInvitation(UserInvitation invitation, String inviteLink) {
    }
}

package com.ems.accessrequest.service;

import com.ems.accessrequest.dto.AccessRequestResponse;
import com.ems.accessrequest.dto.ApproveAccessRequestRequest;
import com.ems.accessrequest.dto.ApproveAccessRequestResponse;
import com.ems.accessrequest.dto.PublicAccessRequestAckResponse;
import com.ems.accessrequest.dto.PublicAccessRequestCreateRequest;
import com.ems.accessrequest.dto.RejectAccessRequestRequest;
import com.ems.accessrequest.entity.AccessRequest;
import com.ems.accessrequest.repository.AccessRequestRepository;
import com.ems.audit.service.AuditService;
import com.ems.common.PageResponse;
import com.ems.enums.AccessRequestStatus;
import com.ems.enums.AuditAction;
import com.ems.enums.RoleName;
import com.ems.exception.BusinessRuleException;
import com.ems.exception.ResourceNotFoundException;
import com.ems.notification.dto.AccessRequestSubmittedEvent;
import com.ems.notification.dto.InvitationNotificationEvent;
import com.ems.notification.service.LoginNotificationService;
import com.ems.user.entity.Role;
import com.ems.user.entity.User;
import com.ems.user.repository.RoleRepository;
import com.ems.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Handles public access requests and strict administrator-only approval, rejection, and onboarding workflows.
 */
@Service
@RequiredArgsConstructor
public class AccessRequestService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final String GENERIC_PUBLIC_ACK =
            "Your access request has been received. If eligible, an administrator will review it shortly.";

    private final AccessRequestRepository accessRequestRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final InvitationService invitationService;
    private final AuditService auditService;
    private final LoginNotificationService loginNotificationService;

    /**
     * Accepts a visitor access request without exposing existing user accounts or duplicate pending states.
     */
    @Transactional
    public PublicAccessRequestAckResponse submitPublicRequest(
            PublicAccessRequestCreateRequest request,
            String clientIp
    ) {
        String normalizedEmail = request.email().trim().toLowerCase();
        String fullName = sanitizeText(request.fullName(), 120);
        String organization = sanitizeOptionalText(request.organization(), 150);
        String reason = sanitizeText(request.reason(), 1000);

        if (!StringUtils.hasText(fullName) || fullName.length() < 2) {
            throw new BusinessRuleException("Full name must contain at least 2 valid characters");
        }
        if (!StringUtils.hasText(reason) || reason.length() < 10) {
            throw new BusinessRuleException("Reason for access must contain at least 10 valid characters");
        }

        // Prevent user enumeration and duplicate pending requests silently behind a uniform 202 acknowledgement.
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)
                || accessRequestRepository.existsByEmailIgnoreCaseAndStatus(normalizedEmail, AccessRequestStatus.PENDING)) {
            auditService.record(
                    null,
                    normalizedEmail,
                    AuditAction.ACCESS_REQUEST_SUBMITTED,
                    "ACCESS_REQUEST",
                    "DEDUPED",
                    "Duplicate or existing-account access request suppressed cleanly",
                    buildClientMetadata(clientIp, organization)
            );
            return new PublicAccessRequestAckResponse("RECEIVED", GENERIC_PUBLIC_ACK);
        }

        AccessRequest entity = new AccessRequest();
        entity.setFullName(fullName);
        entity.setEmail(normalizedEmail);
        entity.setOrganization(organization);
        entity.setReason(reason);
        entity.setStatus(AccessRequestStatus.PENDING);
        entity.setPendingEmailKey(normalizedEmail);

        try {
            AccessRequest saved = accessRequestRepository.saveAndFlush(entity);
            auditService.record(
                    null,
                    normalizedEmail,
                    AuditAction.ACCESS_REQUEST_SUBMITTED,
                    "ACCESS_REQUEST",
                    saved.getId(),
                    "Public access request submitted by " + fullName,
                    buildClientMetadata(clientIp, organization)
            );
            loginNotificationService.notifyAccessRequestSubmitted(new AccessRequestSubmittedEvent(
                    saved.getId(),
                    saved.getFullName(),
                    saved.getEmail(),
                    saved.getOrganization(),
                    saved.getCreatedAt()
            ));
        } catch (DataIntegrityViolationException concurrentDuplicate) {
            return new PublicAccessRequestAckResponse("RECEIVED", GENERIC_PUBLIC_ACK);
        }

        return new PublicAccessRequestAckResponse("RECEIVED", GENERIC_PUBLIC_ACK);
    }

    @Transactional(readOnly = true)
    public PageResponse<AccessRequestResponse> listRequests(AccessRequestStatus status, Pageable pageable) {
        Page<AccessRequest> page = status != null
                ? accessRequestRepository.findByStatusOrderByCreatedAtDesc(status, pageable)
                : accessRequestRepository.findAllByOrderByCreatedAtDesc(pageable);

        Set<Long> reviewerIds = page.getContent().stream()
                .map(AccessRequest::getReviewedBy)
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Long, String> reviewerEmails = reviewerIds.isEmpty()
                ? java.util.Collections.emptyMap()
                : userRepository.findAllById(reviewerIds).stream()
                        .collect(Collectors.toMap(User::getId, User::getEmail));

        return PageResponse.from(
                page,
                req -> toResponse(req, req.getReviewedBy() != null ? reviewerEmails.get(req.getReviewedBy()) : null)
        );
    }

    @Transactional(readOnly = true)
    public AccessRequestResponse getRequest(Long id) {
        AccessRequest req = accessRequestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Access request not found with id: " + id));
        String reviewerEmail = req.getReviewedBy() != null
                ? userRepository.findById(req.getReviewedBy()).map(User::getEmail).orElse(null)
                : null;
        return toResponse(req, reviewerEmail);
    }

    @Transactional
    public ApproveAccessRequestResponse approveRequest(
            Long requestId,
            ApproveAccessRequestRequest request,
            Long adminUserId
    ) {
        AccessRequest accessRequest = accessRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Access request not found with id: " + requestId));

        if (accessRequest.getStatus() != AccessRequestStatus.PENDING) {
            throw new BusinessRuleException("Only pending access requests can be approved");
        }

        RoleName assignedRoleName = request.role();
        Role assignedRole = roleRepository.findByName(assignedRoleName)
                .orElseThrow(() -> new ResourceNotFoundException("Role not found: " + assignedRoleName));

        User account = userRepository.findByEmailIgnoreCase(accessRequest.getEmail())
                .map(existing -> {
                    existing.setRoles(new java.util.HashSet<>(Set.of(assignedRole)));
                    existing.setActive(false);
                    existing.setTokenVersion(existing.getTokenVersion() + 1);
                    return userRepository.save(existing);
                })
                .orElseGet(() -> createPendingInvitedAccount(accessRequest.getEmail(), assignedRole));

        Instant now = Instant.now();
        accessRequest.setStatus(AccessRequestStatus.APPROVED);
        accessRequest.setPendingEmailKey(null);
        accessRequest.setAssignedRole(assignedRoleName);
        accessRequest.setReviewedBy(adminUserId);
        accessRequest.setReviewedAt(now);
        accessRequest.setReviewerNotes(sanitizeOptionalText(request.reviewerNotes(), 500));
        AccessRequest savedRequest = accessRequestRepository.save(accessRequest);

        InvitationService.IssuedInvitation issued = invitationService.issueInvitation(
                account,
                savedRequest.getId(),
                adminUserId
        );

        auditService.recordCurrentActor(
                AuditAction.ACCESS_REQUEST_APPROVED,
                "ACCESS_REQUEST",
                savedRequest.getId(),
                "Approved access request for " + savedRequest.getEmail() + " with role " + assignedRoleName
        );
        auditService.recordCurrentActor(
                AuditAction.INVITATION_SENT,
                "USER",
                account.getId(),
                "Issued single-use invitation for " + account.getEmail()
        );

        loginNotificationService.notifyInvitationIssued(new InvitationNotificationEvent(
                account.getEmail(),
                savedRequest.getFullName(),
                assignedRoleName.name(),
                issued.inviteLink(),
                issued.invitation().getExpiresAt()
        ));

        String reviewerEmail = userRepository.findById(adminUserId).map(User::getEmail).orElse(null);
        return new ApproveAccessRequestResponse(
                toResponse(savedRequest, reviewerEmail),
                account.getId(),
                issued.inviteLink(),
                issued.invitation().getExpiresAt()
        );
    }

    @Transactional
    public AccessRequestResponse rejectRequest(
            Long requestId,
            RejectAccessRequestRequest request,
            Long adminUserId
    ) {
        AccessRequest accessRequest = accessRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Access request not found with id: " + requestId));

        if (accessRequest.getStatus() != AccessRequestStatus.PENDING) {
            throw new BusinessRuleException("Only pending access requests can be rejected");
        }

        accessRequest.setStatus(AccessRequestStatus.REJECTED);
        accessRequest.setPendingEmailKey(null);
        accessRequest.setReviewedBy(adminUserId);
        accessRequest.setReviewedAt(Instant.now());
        accessRequest.setReviewerNotes(sanitizeOptionalText(request != null ? request.reviewerNotes() : null, 500));
        AccessRequest saved = accessRequestRepository.save(accessRequest);

        auditService.recordCurrentActor(
                AuditAction.ACCESS_REQUEST_REJECTED,
                "ACCESS_REQUEST",
                saved.getId(),
                "Rejected access request for " + saved.getEmail()
        );

        String reviewerEmail = userRepository.findById(adminUserId).map(User::getEmail).orElse(null);
        return toResponse(saved, reviewerEmail);
    }

    private User createPendingInvitedAccount(String email, Role assignedRole) {
        byte[] entropy = new byte[32];
        SECURE_RANDOM.nextBytes(entropy);
        String unusableInitialSecret = Base64.getUrlEncoder().withoutPadding().encodeToString(entropy);

        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(unusableInitialSecret));
        user.setActive(false);
        user.setTokenVersion(0);
        user.setRoles(new java.util.HashSet<>(Set.of(assignedRole)));
        return userRepository.save(user);
    }

    private AccessRequestResponse toResponse(AccessRequest req, String reviewerEmail) {
        return new AccessRequestResponse(
                req.getId(),
                req.getFullName(),
                req.getEmail(),
                req.getOrganization(),
                req.getReason(),
                req.getStatus(),
                req.getAssignedRole(),
                req.getReviewedBy(),
                reviewerEmail,
                req.getReviewerNotes(),
                req.getReviewedAt(),
                req.getCreatedAt(),
                req.getUpdatedAt()
        );
    }

    private String sanitizeText(String raw, int maxLength) {
        if (raw == null) {
            return "";
        }
        String cleaned = raw.replaceAll("\\p{Cntrl}", " ").replaceAll("\\s+", " ").trim();
        return cleaned.length() > maxLength ? cleaned.substring(0, maxLength) : cleaned;
    }

    private String sanitizeOptionalText(String raw, int maxLength) {
        if (!StringUtils.hasText(raw)) {
            return null;
        }
        String cleaned = sanitizeText(raw, maxLength);
        return StringUtils.hasText(cleaned) ? cleaned : null;
    }

    private String buildClientMetadata(String clientIp, String organization) {
        String safeIp = StringUtils.hasText(clientIp) ? escapeJson(clientIp) : "unknown";
        if (StringUtils.hasText(organization)) {
            return "{\"ip\":\"" + safeIp + "\",\"organization\":\"" + escapeJson(organization) + "\"}";
        }
        return "{\"ip\":\"" + safeIp + "\"}";
    }

    private String escapeJson(String value) {
        return value.replace("\\", "\\\\").replace("\"", "\\\"").replaceAll("[\\r\\n\\t]+", " ");
    }
}

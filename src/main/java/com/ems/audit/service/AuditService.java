package com.ems.audit.service;

import com.ems.audit.dto.AuditLogResponse;
import com.ems.audit.entity.AuditLog;
import com.ems.audit.repository.AuditLogRepository;
import com.ems.audit.repository.AuditLogSpecification;
import com.ems.common.PageResponse;
import com.ems.enums.AuditAction;
import com.ems.security.CustomUserDetails;
import com.ems.security.RequestCorrelationFilter;
import lombok.RequiredArgsConstructor;
import org.slf4j.MDC;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.Collection;

/**
 * Records non-sensitive, append-only audit trail events.
 */
@Service
@RequiredArgsConstructor
public class AuditService {

    private static final int MAX_CORRELATION_LENGTH = 64;
    private static final int MAX_DETAILS_LENGTH = 1000;
    private static final int MAX_METADATA_LENGTH = 2000;

    private final AuditLogRepository auditLogRepository;

    @Transactional
    public void recordCurrentActor(AuditAction action, String targetType, Object targetId, String details) {
        recordCurrentActor(action, targetType, targetId, details, null);
    }

    @Transactional
    public void recordCurrentActor(
            AuditAction action,
            String targetType,
            Object targetId,
            String details,
            String metadata
    ) {
        ActorInfo actor = resolveCurrentActor();
        saveAuditEntry(actor.userId(), actor.email(), action, targetType, targetId, details, metadata);
    }

    @Transactional
    public void record(
            Long actorUserId,
            String actorEmail,
            AuditAction action,
            String targetType,
            Object targetId,
            String details
    ) {
        record(actorUserId, actorEmail, action, targetType, targetId, details, null);
    }

    @Transactional
    public void record(
            Long actorUserId,
            String actorEmail,
            AuditAction action,
            String targetType,
            Object targetId,
            String details,
            String metadata
    ) {
        saveAuditEntry(actorUserId, actorEmail, action, targetType, targetId, details, metadata);
    }

    /**
     * Persists an audit record in an isolated transaction so security events (such as failed logins)
     * are retained even when the outer authentication transaction rolls back.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordInNewTransaction(
            Long actorUserId,
            String actorEmail,
            AuditAction action,
            String targetType,
            Object targetId,
            String details,
            String metadata
    ) {
        saveAuditEntry(actorUserId, actorEmail, action, targetType, targetId, details, metadata);
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> getAuditLogs(AuditAction action, Pageable pageable) {
        Page<AuditLog> page = action != null
                ? auditLogRepository.findByActionOrderByCreatedAtDesc(action, pageable)
                : auditLogRepository.findAllByOrderByCreatedAtDesc(pageable);

        return PageResponse.from(page, this::toResponse);
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> getAuditLogs(
            AuditAction action,
            String actorEmail,
            Instant from,
            Instant to,
            Pageable pageable
    ) {
        if (action == null && !StringUtils.hasText(actorEmail) && from == null && to == null) {
            return getAuditLogs(null, pageable);
        }
        Pageable sorted = withDefaultCreatedDescSort(pageable);
        Page<AuditLog> page = auditLogRepository.findAll(
                AuditLogSpecification.withFilters(action, null, actorEmail, null, null, null, from, to),
                sorted
        );
        return PageResponse.from(page, this::toResponse);
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> searchMonitoringLogs(
            AuditAction action,
            Collection<AuditAction> actions,
            String actorEmail,
            Collection<String> actorEmailsIn,
            Long relatedUserId,
            String relatedUserEmail,
            Instant from,
            Instant to,
            Pageable pageable
    ) {
        Pageable sorted = withDefaultCreatedDescSort(pageable);
        Page<AuditLog> page = auditLogRepository.findAll(
                AuditLogSpecification.withFilters(
                        action, actions, actorEmail, actorEmailsIn, relatedUserId, relatedUserEmail, from, to
                ),
                sorted
        );
        return PageResponse.from(page, this::toResponse);
    }

    public AuditLogResponse toResponse(AuditLog log) {
        return new AuditLogResponse(
                log.getId(),
                log.getActorUserId(),
                log.getActorEmail(),
                log.getAction(),
                log.getTargetType(),
                log.getTargetId(),
                log.getDetails(),
                log.getMetadata(),
                log.getCorrelationId(),
                log.getCreatedAt()
        );
    }

    private void saveAuditEntry(
            Long actorUserId,
            String actorEmail,
            AuditAction action,
            String targetType,
            Object targetId,
            String details,
            String metadata
    ) {
        AuditLog logEntry = new AuditLog();
        logEntry.setActorUserId(actorUserId);
        logEntry.setActorEmail(StringUtils.hasText(actorEmail) ? truncate(actorEmail.trim(), 150) : "SYSTEM");
        logEntry.setAction(action);
        logEntry.setTargetType(truncate(targetType, 50));
        logEntry.setTargetId(truncate(String.valueOf(targetId), 64));
        logEntry.setDetails(truncate(details, MAX_DETAILS_LENGTH));
        logEntry.setMetadata(truncate(metadata, MAX_METADATA_LENGTH));
        logEntry.setCorrelationId(resolveCorrelationId());
        auditLogRepository.save(logEntry);
    }

    private ActorInfo resolveCurrentActor() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof CustomUserDetails principal) {
            return new ActorInfo(principal.getUserId(), principal.getEmail());
        }
        if (auth != null && StringUtils.hasText(auth.getName())) {
            return new ActorInfo(null, auth.getName());
        }
        return new ActorInfo(null, "SYSTEM");
    }

    private String resolveCorrelationId() {
        String correlationId = MDC.get(RequestCorrelationFilter.CORRELATION_MDC_KEY);
        return StringUtils.hasText(correlationId) ? truncate(correlationId, MAX_CORRELATION_LENGTH) : null;
    }

    private Pageable withDefaultCreatedDescSort(Pageable pageable) {
        if (pageable.getSort().isSorted()) {
            return pageable;
        }
        return PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), Sort.by(Sort.Direction.DESC, "createdAt"));
    }

    private String truncate(String value, int maxLength) {
        if (value == null) {
            return null;
        }
        return value.length() > maxLength ? value.substring(0, maxLength) : value;
    }

    private record ActorInfo(Long userId, String email) {
    }
}

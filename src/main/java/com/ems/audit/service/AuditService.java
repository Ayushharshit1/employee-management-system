package com.ems.audit.service;

import com.ems.audit.dto.AuditLogResponse;
import com.ems.audit.entity.AuditLog;
import com.ems.audit.repository.AuditLogRepository;
import com.ems.common.PageResponse;
import com.ems.enums.AuditAction;
import com.ems.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Records non-sensitive audit trail events inside the active database transaction.
 */
@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    @Transactional
    public void recordCurrentActor(AuditAction action, String targetType, Object targetId, String details) {
        Long actorId = null;
        String actorEmail = "SYSTEM";

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof CustomUserDetails principal) {
            actorId = principal.getUserId();
            actorEmail = principal.getEmail();
        } else if (auth != null && auth.getName() != null) {
            actorEmail = auth.getName();
        }

        record(actorId, actorEmail, action, targetType, targetId, details);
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
        AuditLog logEntry = new AuditLog();
        logEntry.setActorUserId(actorUserId);
        logEntry.setActorEmail(actorEmail);
        logEntry.setAction(action);
        logEntry.setTargetType(targetType);
        logEntry.setTargetId(String.valueOf(targetId));
        logEntry.setDetails(details);
        auditLogRepository.save(logEntry);
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> getAuditLogs(AuditAction action, Pageable pageable) {
        Page<AuditLog> page = action != null
                ? auditLogRepository.findByActionOrderByCreatedAtDesc(action, pageable)
                : auditLogRepository.findAllByOrderByCreatedAtDesc(pageable);

        return PageResponse.from(page, this::toResponse);
    }

    private AuditLogResponse toResponse(AuditLog log) {
        return new AuditLogResponse(
                log.getId(),
                log.getActorUserId(),
                log.getActorEmail(),
                log.getAction(),
                log.getTargetType(),
                log.getTargetId(),
                log.getDetails(),
                log.getCreatedAt()
        );
    }
}

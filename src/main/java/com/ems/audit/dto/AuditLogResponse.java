package com.ems.audit.dto;

import com.ems.enums.AuditAction;

import java.time.Instant;

public record AuditLogResponse(
        Long id,
        Long actorUserId,
        String actorEmail,
        AuditAction action,
        String targetType,
        String targetId,
        String details,
        String metadata,
        String correlationId,
        Instant createdAt
) {
}

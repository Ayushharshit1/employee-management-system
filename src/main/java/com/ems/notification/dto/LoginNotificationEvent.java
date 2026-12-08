package com.ems.notification.dto;

import java.time.Instant;
import java.util.Set;

/**
 * Non-sensitive login event payload delivered to notification providers.
 */
public record LoginNotificationEvent(
        Long userId,
        String userEmail,
        Set<String> roles,
        Instant loginTimestamp,
        String clientIp,
        String userAgent,
        String correlationId
) {
}

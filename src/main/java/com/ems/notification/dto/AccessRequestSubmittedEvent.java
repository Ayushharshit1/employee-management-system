package com.ems.notification.dto;

import java.time.Instant;

/**
 * Admin alert payload when a new public access request is submitted.
 */
public record AccessRequestSubmittedEvent(
        Long requestId,
        String requesterName,
        String requesterEmail,
        String organization,
        Instant submittedAt
) {
}

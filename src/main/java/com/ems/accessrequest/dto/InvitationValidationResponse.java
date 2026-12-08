package com.ems.accessrequest.dto;

import java.time.Instant;

/**
 * Minimal invitation status response for public validation without leaking account metadata.
 */
public record InvitationValidationResponse(
        boolean valid,
        String status,
        String maskedEmail,
        Instant expiresAt,
        String message
) {
}

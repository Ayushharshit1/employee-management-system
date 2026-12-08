package com.ems.accessrequest.dto;

import java.time.Instant;

/**
 * Returned once to the approving administrator with a one-time setup link (never persisted in plaintext).
 */
public record ApproveAccessRequestResponse(
        AccessRequestResponse request,
        Long provisionedUserId,
        String invitationLink,
        Instant invitationExpiresAt
) {
}

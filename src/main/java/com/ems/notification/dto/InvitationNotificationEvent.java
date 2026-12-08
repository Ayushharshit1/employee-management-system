package com.ems.notification.dto;

import java.time.Instant;

/**
 * Password-free invitation notification payload delivered after admin approval.
 */
public record InvitationNotificationEvent(
        String recipientEmail,
        String fullName,
        String assignedRole,
        String inviteLink,
        Instant expiresAt
) {
}

package com.ems.accessrequest.dto;

/**
 * Non-enumerating acknowledgement returned to public visitors regardless of existing user or pending-request state.
 */
public record PublicAccessRequestAckResponse(
        String referenceStatus,
        String message
) {
}

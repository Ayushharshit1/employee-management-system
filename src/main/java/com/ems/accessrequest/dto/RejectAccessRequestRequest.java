package com.ems.accessrequest.dto;

import jakarta.validation.constraints.Size;

public record RejectAccessRequestRequest(
        @Size(max = 500, message = "Reviewer notes cannot exceed 500 characters")
        String reviewerNotes
) {
}

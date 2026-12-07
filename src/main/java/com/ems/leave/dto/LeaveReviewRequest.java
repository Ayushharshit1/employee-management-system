package com.ems.leave.dto;

import jakarta.validation.constraints.Size;

public record LeaveReviewRequest(
        @Size(max = 500, message = "Reviewer comment cannot exceed 500 characters")
        String comment
) {
}

package com.ems.leave.dto;

import com.ems.enums.LeaveStatus;
import com.ems.enums.LeaveType;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record LeaveRequestResponse(
        Long leaveRequestId,
        Long employeeId,
        String employeeCode,
        String employeeName,
        LeaveType leaveType,
        LocalDate startDate,
        LocalDate endDate,
        BigDecimal numberOfDays,
        String reason,
        LeaveStatus status,
        Long reviewedByUserId,
        String reviewedByEmail,
        String reviewerComment,
        Instant appliedAt,
        Instant reviewedAt
) {
}

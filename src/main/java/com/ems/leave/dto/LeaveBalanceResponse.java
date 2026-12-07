package com.ems.leave.dto;

import com.ems.enums.LeaveType;

import java.math.BigDecimal;

public record LeaveBalanceResponse(
        LeaveType leaveType,
        Integer leaveYear,
        BigDecimal allocatedDays,
        BigDecimal usedDays,
        BigDecimal remainingDays
) {
}

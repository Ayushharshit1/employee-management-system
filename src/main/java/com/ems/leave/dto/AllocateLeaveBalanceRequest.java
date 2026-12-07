package com.ems.leave.dto;

import com.ems.enums.LeaveType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record AllocateLeaveBalanceRequest(
        @NotNull(message = "Employee ID is required")
        Long employeeId,

        @NotNull(message = "Leave type is required")
        LeaveType leaveType,

        @NotNull(message = "Leave year is required")
        @Min(value = 2000, message = "Leave year must be 2000 or later")
        @Max(value = 2100, message = "Leave year must be 2100 or earlier")
        Integer leaveYear,

        @NotNull(message = "Allocated days is required")
        @DecimalMin(value = "0.0", message = "Allocated days cannot be negative")
        BigDecimal allocatedDays
) {
}

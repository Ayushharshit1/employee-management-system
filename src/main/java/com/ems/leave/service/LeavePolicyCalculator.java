package com.ems.leave.service;

import com.ems.config.AppProperties;
import com.ems.enums.LeaveType;
import com.ems.exception.BusinessRuleException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/**
 * Encapsulates configurable leave date validation, day calculation, and annual quota defaults.
 */
@Component
@RequiredArgsConstructor
public class LeavePolicyCalculator {

    private final AppProperties appProperties;

    public void validateDates(LocalDate startDate, LocalDate endDate, LocalDate today) {
        if (endDate.isBefore(startDate)) {
            throw new BusinessRuleException("End date cannot be before start date");
        }
        if (!appProperties.getLeave().isAllowPastDates() && startDate.isBefore(today)) {
            throw new BusinessRuleException("Leave requests for past dates are not allowed by policy");
        }
    }

    public BigDecimal calculateDays(LocalDate startDate, LocalDate endDate) {
        long days;
        if (appProperties.getLeave().isExcludeWeekends()) {
            days = 0;
            for (LocalDate d = startDate; !d.isAfter(endDate); d = d.plusDays(1)) {
                DayOfWeek dow = d.getDayOfWeek();
                if (dow != DayOfWeek.SATURDAY && dow != DayOfWeek.SUNDAY) {
                    days++;
                }
            }
            if (days == 0) {
                throw new BusinessRuleException("Selected leave date range contains zero working days");
            }
        } else {
            days = ChronoUnit.DAYS.between(startDate, endDate) + 1;
        }
        return BigDecimal.valueOf(days).setScale(1, RoundingMode.HALF_UP);
    }

    public BigDecimal defaultQuota(LeaveType leaveType) {
        return switch (leaveType) {
            case CASUAL -> BigDecimal.valueOf(appProperties.getLeave().getDefaultCasualQuota()).setScale(1, RoundingMode.HALF_UP);
            case SICK -> BigDecimal.valueOf(appProperties.getLeave().getDefaultSickQuota()).setScale(1, RoundingMode.HALF_UP);
            case EARNED -> BigDecimal.valueOf(appProperties.getLeave().getDefaultEarnedQuota()).setScale(1, RoundingMode.HALF_UP);
            case UNPAID -> BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
        };
    }
}

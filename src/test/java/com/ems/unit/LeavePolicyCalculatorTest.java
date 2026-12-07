package com.ems.unit;

import com.ems.config.AppProperties;
import com.ems.exception.BusinessRuleException;
import com.ems.leave.service.LeavePolicyCalculator;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LeavePolicyCalculatorTest {

    @Test
    void rejectsEndDateBeforeStartDate() {
        AppProperties props = new AppProperties();
        LeavePolicyCalculator calculator = new LeavePolicyCalculator(props);

        assertThatThrownBy(() -> calculator.validateDates(
                LocalDate.of(2027, 5, 10),
                LocalDate.of(2027, 5, 8),
                LocalDate.of(2027, 5, 1)
        )).isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("End date cannot be before start date");
    }

    @Test
    void rejectsPastDatesWhenPolicyDisallows() {
        AppProperties props = new AppProperties();
        props.getLeave().setAllowPastDates(false);
        LeavePolicyCalculator calculator = new LeavePolicyCalculator(props);

        assertThatThrownBy(() -> calculator.validateDates(
                LocalDate.of(2027, 5, 1),
                LocalDate.of(2027, 5, 2),
                LocalDate.of(2027, 5, 5)
        )).isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void calculatesInclusiveCalendarDaysByDefault() {
        AppProperties props = new AppProperties();
        LeavePolicyCalculator calculator = new LeavePolicyCalculator(props);

        // Friday to Monday = 4 calendar days
        BigDecimal days = calculator.calculateDays(
                LocalDate.of(2027, 1, 8),
                LocalDate.of(2027, 1, 11)
        );
        assertThat(days).isEqualByComparingTo("4.0");
    }

    @Test
    void excludesWeekendsWhenConfigured() {
        AppProperties props = new AppProperties();
        props.getLeave().setExcludeWeekends(true);
        LeavePolicyCalculator calculator = new LeavePolicyCalculator(props);

        // Friday (Jan 8) to Monday (Jan 11) = 2 working days
        BigDecimal days = calculator.calculateDays(
                LocalDate.of(2027, 1, 8),
                LocalDate.of(2027, 1, 11)
        );
        assertThat(days).isEqualByComparingTo("2.0");

        // Saturday-Sunday only throws
        assertThatThrownBy(() -> calculator.calculateDays(
                LocalDate.of(2027, 1, 9),
                LocalDate.of(2027, 1, 10)
        )).isInstanceOf(BusinessRuleException.class);
    }
}

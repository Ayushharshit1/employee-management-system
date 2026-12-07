package com.ems.unit;

import com.ems.employee.entity.Employee;
import com.ems.employee.repository.EmployeeRepository;
import com.ems.enums.EmploymentStatus;
import com.ems.enums.LeaveStatus;
import com.ems.enums.RoleName;
import com.ems.exception.BusinessRuleException;
import com.ems.exception.ForbiddenOperationException;
import com.ems.leave.mapper.LeaveMapper;
import com.ems.leave.repository.LeaveRequestRepository;
import com.ems.reporting.dto.DepartmentEmployeeCountDto;
import com.ems.reporting.dto.EmployeeSummaryReport;
import com.ems.reporting.dto.LeaveSummaryReport;
import com.ems.reporting.dto.MonthlyEmployeeGrowthReport;
import com.ems.reporting.dto.MonthlyLeaveReport;
import com.ems.reporting.service.ReportingService;
import com.ems.security.CustomUserDetails;
import com.ems.user.entity.Role;
import com.ems.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageRequest;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReportingServiceTest {

    @Mock
    private EmployeeRepository employeeRepository;

    @Mock
    private LeaveRequestRepository leaveRequestRepository;

    private ReportingService reportingService;

    @BeforeEach
    void setUp() {
        reportingService = new ReportingService(employeeRepository, leaveRequestRepository, new LeaveMapper());
    }

    @Test
    void aggregatesEmployeeSummaryCountsCorrectly() {
        when(employeeRepository.countEmployeesByStatus()).thenReturn(List.of(
                new Object[]{EmploymentStatus.ACTIVE, 10L},
                new Object[]{EmploymentStatus.ON_LEAVE, 2L},
                new Object[]{EmploymentStatus.INACTIVE, 1L},
                new Object[]{EmploymentStatus.RESIGNED, 3L}
        ));

        EmployeeSummaryReport report = reportingService.getEmployeeSummary();

        assertThat(report.totalEmployees()).isEqualTo(16L);
        assertThat(report.activeEmployees()).isEqualTo(10L);
        assertThat(report.onLeaveEmployees()).isEqualTo(2L);
        assertThat(report.inactiveEmployees()).isEqualTo(4L);
    }

    @Test
    void mapsDepartmentEmployeeCounts() {
        when(employeeRepository.countEmployeesByDepartment()).thenReturn(List.<Object[]>of(
                new Object[]{1L, "Engineering", "ENG", true, 8L, 7L}
        ));

        List<DepartmentEmployeeCountDto> result = reportingService.getEmployeeCountsByDepartment();

        assertThat(result).hasSize(1);
        assertThat(result.getFirst().departmentCode()).isEqualTo("ENG");
        assertThat(result.getFirst().totalEmployees()).isEqualTo(8L);
        assertThat(result.getFirst().activeEmployees()).isEqualTo(7L);
    }

    @Test
    void aggregatesLeaveSummaryAndMonthlyStats() {
        when(leaveRequestRepository.countLeaveRequestsByStatus()).thenReturn(List.of(
                new Object[]{LeaveStatus.PENDING, 3L},
                new Object[]{LeaveStatus.APPROVED, 5L},
                new Object[]{LeaveStatus.REJECTED, 1L}
        ));

        LeaveSummaryReport summary = reportingService.getLeaveSummary();
        assertThat(summary.totalRequests()).isEqualTo(9L);
        assertThat(summary.pendingRequests()).isEqualTo(3L);
        assertThat(summary.approvedRequests()).isEqualTo(5L);
        assertThat(summary.rejectedRequests()).isEqualTo(1L);
        assertThat(summary.cancelledRequests()).isZero();

        when(leaveRequestRepository.findMonthlyLeaveStatsByYear(2027)).thenReturn(List.<Object[]>of(
                new Object[]{2, 4L, 3L, 1L, 0L, new BigDecimal("6.0")}
        ));

        MonthlyLeaveReport monthly = reportingService.getMonthlyLeaveStats(2027);
        assertThat(monthly.year()).isEqualTo(2027);
        assertThat(monthly.months()).hasSize(1);
        assertThat(monthly.months().getFirst().month()).isEqualTo(2);
        assertThat(monthly.months().getFirst().approvedDays()).isEqualByComparingTo("6.0");
    }

    @Test
    void rejectsOutOfRangeYear() {
        assertThatThrownBy(() -> reportingService.getMonthlyLeaveStats(1990))
                .isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void employeeCannotViewAnotherEmployeesLeaveHistoryReport() {
        User owner = new User();
        owner.setId(1L);
        owner.setEmail("owner@ems.local");
        owner.setRoles(Set.of(new Role(RoleName.ROLE_EMPLOYEE)));

        User other = new User();
        other.setId(2L);
        other.setEmail("other@ems.local");
        other.setRoles(Set.of(new Role(RoleName.ROLE_EMPLOYEE)));

        Employee employee = new Employee();
        employee.setId(10L);
        employee.setUser(owner);

        when(employeeRepository.findWithDetailsById(10L)).thenReturn(Optional.of(employee));

        assertThatThrownBy(() -> reportingService.getEmployeeLeaveHistory(
                10L, new CustomUserDetails(other), PageRequest.of(0, 10)
        )).isInstanceOf(ForbiddenOperationException.class);
    }

    @Test
    void computesCumulativeMonthlyEmployeeGrowth() {
        when(employeeRepository.countEmployeesJoinedBeforeYear(2026)).thenReturn(3L);
        when(employeeRepository.countNewHiresByMonthInYear(2026)).thenReturn(List.of(
                new Object[]{1, 2L},
                new Object[]{4, 1L}
        ));

        MonthlyEmployeeGrowthReport growth = reportingService.getMonthlyEmployeeGrowth(2026);

        assertThat(growth.year()).isEqualTo(2026);
        assertThat(growth.months()).hasSize(12);
        assertThat(growth.months().get(0).newHires()).isEqualTo(2L);
        assertThat(growth.months().get(0).cumulativeEmployees()).isEqualTo(5L);
        assertThat(growth.months().get(3).newHires()).isEqualTo(1L);
        assertThat(growth.months().get(3).cumulativeEmployees()).isEqualTo(6L);
        assertThat(growth.months().get(11).cumulativeEmployees()).isEqualTo(6L);
    }

    @Test
    void handlesEmptyDatasetsCleanly() {
        when(employeeRepository.countEmployeesByStatus()).thenReturn(List.of());
        when(employeeRepository.countEmployeesByDepartment()).thenReturn(List.of());
        when(leaveRequestRepository.countLeaveRequestsByStatus()).thenReturn(List.of());
        when(employeeRepository.countEmployeesJoinedBeforeYear(2026)).thenReturn(0L);
        when(employeeRepository.countNewHiresByMonthInYear(2026)).thenReturn(List.of());

        EmployeeSummaryReport empSummary = reportingService.getEmployeeSummary();
        LeaveSummaryReport leaveSummary = reportingService.getLeaveSummary();
        List<DepartmentEmployeeCountDto> deptCounts = reportingService.getEmployeeCountsByDepartment();
        MonthlyEmployeeGrowthReport growth = reportingService.getMonthlyEmployeeGrowth(2026);

        assertThat(empSummary.totalEmployees()).isZero();
        assertThat(leaveSummary.totalRequests()).isZero();
        assertThat(deptCounts).isEmpty();
        assertThat(growth.months()).hasSize(12);
        assertThat(growth.months()).allMatch(m -> m.newHires() == 0L && m.cumulativeEmployees() == 0L);
    }
}

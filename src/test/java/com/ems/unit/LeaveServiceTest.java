package com.ems.unit;

import com.ems.audit.service.AuditService;
import com.ems.common.PageResponse;
import com.ems.config.AppProperties;
import com.ems.employee.entity.Employee;
import com.ems.employee.repository.EmployeeRepository;
import com.ems.enums.EmploymentStatus;
import com.ems.enums.LeaveStatus;
import com.ems.enums.LeaveType;
import com.ems.exception.BusinessRuleException;
import com.ems.exception.ForbiddenOperationException;
import com.ems.leave.dto.ApplyLeaveRequest;
import com.ems.leave.dto.LeaveRequestResponse;
import com.ems.leave.dto.LeaveReviewRequest;
import com.ems.leave.entity.LeaveBalance;
import com.ems.leave.entity.LeaveRequest;
import com.ems.leave.mapper.LeaveMapper;
import com.ems.leave.repository.LeaveBalanceRepository;
import com.ems.leave.repository.LeaveRequestRepository;
import com.ems.leave.service.LeavePolicyCalculator;
import com.ems.leave.service.LeaveService;
import com.ems.user.entity.User;
import com.ems.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LeaveServiceTest {

    @Mock
    private LeaveRequestRepository leaveRequestRepository;

    @Mock
    private LeaveBalanceRepository leaveBalanceRepository;

    @Mock
    private EmployeeRepository employeeRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private AuditService auditService;

    private LeaveService leaveService;
    private Employee employee;
    private User employeeUser;
    private User hrUser;

    @BeforeEach
    void setUp() {
        AppProperties props = new AppProperties();
        leaveService = new LeaveService(
                leaveRequestRepository,
                leaveBalanceRepository,
                employeeRepository,
                userRepository,
                new LeavePolicyCalculator(props),
                new LeaveMapper(),
                props,
                auditService
        );

        employeeUser = new User();
        employeeUser.setId(10L);
        employeeUser.setEmail("emp@ems.local");

        hrUser = new User();
        hrUser.setId(20L);
        hrUser.setEmail("hr@ems.local");

        employee = new Employee();
        employee.setId(100L);
        employee.setEmployeeCode("EMP-100");
        employee.setFirstName("Alex");
        employee.setLastName("Roy");
        employee.setEmploymentStatus(EmploymentStatus.ACTIVE);
        employee.setUser(employeeUser);
    }

    @Test
    void applyLeaveRejectsOverlappingRequests() {
        LocalDate start = LocalDate.now().plusDays(5);
        LocalDate end = start.plusDays(2);

        when(employeeRepository.findWithDetailsByUserId(10L)).thenReturn(Optional.of(employee));
        when(leaveRequestRepository.existsOverlappingLeave(
                100L, List.of(LeaveStatus.PENDING, LeaveStatus.APPROVED), start, end
        )).thenReturn(true);

        assertThatThrownBy(() -> leaveService.applyLeave(10L, new ApplyLeaveRequest(
                LeaveType.CASUAL, start, end, "Vacation"
        ))).isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("overlapping");
    }

    @Test
    void applyLeaveRejectsInsufficientBalance() {
        LocalDate start = LocalDate.now().plusDays(10);
        LocalDate end = start.plusDays(4); // 5 days

        LeaveBalance balance = new LeaveBalance();
        balance.setEmployee(employee);
        balance.setLeaveType(LeaveType.CASUAL);
        balance.setLeaveYear(start.getYear());
        balance.setAllocatedDays(new BigDecimal("12.0"));
        balance.setUsedDays(new BigDecimal("10.0"));
        balance.setRemainingDays(new BigDecimal("2.0"));

        when(employeeRepository.findWithDetailsByUserId(10L)).thenReturn(Optional.of(employee));
        when(leaveRequestRepository.existsOverlappingLeave(any(), any(), any(), any())).thenReturn(false);
        when(leaveBalanceRepository.findByEmployeeIdAndLeaveTypeAndLeaveYear(100L, LeaveType.CASUAL, start.getYear()))
                .thenReturn(Optional.of(balance));

        assertThatThrownBy(() -> leaveService.applyLeave(10L, new ApplyLeaveRequest(
                LeaveType.CASUAL, start, end, "Trip"
        ))).isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("Insufficient");
    }

    @Test
    void approveLeaveDeductsPaidBalanceAndRejectsRepeatedApproval() {
        LocalDate start = LocalDate.now().plusDays(3);
        LeaveRequest pending = new LeaveRequest();
        pending.setId(50L);
        pending.setEmployee(employee);
        pending.setLeaveType(LeaveType.SICK);
        pending.setStartDate(start);
        pending.setEndDate(start.plusDays(1));
        pending.setNumberOfDays(new BigDecimal("2.0"));
        pending.setReason("Medical");
        pending.setStatus(LeaveStatus.PENDING);

        LeaveBalance balance = new LeaveBalance();
        balance.setEmployee(employee);
        balance.setLeaveType(LeaveType.SICK);
        balance.setLeaveYear(start.getYear());
        balance.setAllocatedDays(new BigDecimal("10.0"));
        balance.setUsedDays(new BigDecimal("1.0"));
        balance.setRemainingDays(new BigDecimal("9.0"));

        when(leaveRequestRepository.findWithDetailsById(50L)).thenReturn(Optional.of(pending));
        when(userRepository.findById(20L)).thenReturn(Optional.of(hrUser));
        when(leaveBalanceRepository.findByEmployeeIdAndLeaveTypeAndLeaveYear(100L, LeaveType.SICK, start.getYear()))
                .thenReturn(Optional.of(balance));
        when(leaveRequestRepository.save(any(LeaveRequest.class))).thenAnswer(inv -> inv.getArgument(0));

        LeaveRequestResponse approved = leaveService.approveLeave(50L, 20L, new LeaveReviewRequest("Get well soon"));

        assertThat(approved.status()).isEqualTo(LeaveStatus.APPROVED);
        assertThat(balance.getUsedDays()).isEqualByComparingTo("3.0");
        assertThat(balance.getRemainingDays()).isEqualByComparingTo("7.0");

        // Second approval attempt must fail
        assertThatThrownBy(() -> leaveService.approveLeave(50L, 20L, null))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("Only pending");
    }

    @Test
    void unpaidLeaveDoesNotTouchPaidBalances() {
        LocalDate start = LocalDate.now().plusDays(3);
        LeaveRequest pending = new LeaveRequest();
        pending.setId(51L);
        pending.setEmployee(employee);
        pending.setLeaveType(LeaveType.UNPAID);
        pending.setStartDate(start);
        pending.setEndDate(start.plusDays(2));
        pending.setNumberOfDays(new BigDecimal("3.0"));
        pending.setReason("Extended break");
        pending.setStatus(LeaveStatus.PENDING);

        when(leaveRequestRepository.findWithDetailsById(51L)).thenReturn(Optional.of(pending));
        when(userRepository.findById(20L)).thenReturn(Optional.of(hrUser));
        when(leaveRequestRepository.save(any(LeaveRequest.class))).thenAnswer(inv -> inv.getArgument(0));

        LeaveRequestResponse approved = leaveService.approveLeave(51L, 20L, null);

        assertThat(approved.status()).isEqualTo(LeaveStatus.APPROVED);
        verify(leaveBalanceRepository, never()).save(any());
    }

    @Test
    void employeeCannotApproveOwnLeaveRequest() {
        LeaveRequest pending = new LeaveRequest();
        pending.setId(52L);
        pending.setEmployee(employee);
        pending.setStatus(LeaveStatus.PENDING);

        when(leaveRequestRepository.findWithDetailsById(52L)).thenReturn(Optional.of(pending));

        assertThatThrownBy(() -> leaveService.approveLeave(52L, 10L, null))
                .isInstanceOf(ForbiddenOperationException.class);
    }

    @Test
    void employeeCannotCancelAnotherEmployeesLeave() {
        LeaveRequest pending = new LeaveRequest();
        pending.setId(53L);
        pending.setEmployee(employee);
        pending.setStatus(LeaveStatus.PENDING);

        when(leaveRequestRepository.findWithDetailsById(53L)).thenReturn(Optional.of(pending));

        assertThatThrownBy(() -> leaveService.cancelLeave(53L, 999L))
                .isInstanceOf(ForbiddenOperationException.class);
    }

    @Test
    void listsAllLeaveRequestsWithOptionalStatusFilter() {
        LeaveRequest approved = new LeaveRequest();
        approved.setId(70L);
        approved.setEmployee(employee);
        approved.setLeaveType(LeaveType.CASUAL);
        approved.setStartDate(LocalDate.now().plusDays(2));
        approved.setEndDate(LocalDate.now().plusDays(3));
        approved.setNumberOfDays(new BigDecimal("2.0"));
        approved.setReason("Personal");
        approved.setStatus(LeaveStatus.APPROVED);

        PageRequest pageable = PageRequest.of(0, 10);
        when(leaveRequestRepository.findByStatusOrderByAppliedAtDesc(LeaveStatus.APPROVED, pageable))
                .thenReturn(new PageImpl<>(List.of(approved), pageable, 1));

        PageResponse<LeaveRequestResponse> result = leaveService.getAllLeaveRequests(LeaveStatus.APPROVED, pageable);
        assertThat(result.totalElements()).isEqualTo(1);
        assertThat(result.content().getFirst().status()).isEqualTo(LeaveStatus.APPROVED);
    }

    @Test
    void rejectsOutOfRangeYearForLeaveBalances() {
        when(employeeRepository.findWithDetailsByUserId(10L)).thenReturn(Optional.of(employee));
        assertThatThrownBy(() -> leaveService.getMyLeaveBalances(10L, 1999))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("2000 and 2100");
    }
}

package com.ems.reporting.service;

import com.ems.common.PageResponse;
import com.ems.employee.entity.Employee;
import com.ems.employee.repository.EmployeeRepository;
import com.ems.enums.EmploymentStatus;
import com.ems.enums.LeaveStatus;
import com.ems.enums.RoleName;
import com.ems.exception.BusinessRuleException;
import com.ems.exception.ForbiddenOperationException;
import com.ems.exception.ResourceNotFoundException;
import com.ems.leave.dto.LeaveRequestResponse;
import com.ems.leave.mapper.LeaveMapper;
import com.ems.leave.repository.LeaveRequestRepository;
import com.ems.reporting.dto.DepartmentEmployeeCountDto;
import com.ems.reporting.dto.EmployeeSummaryReport;
import com.ems.reporting.dto.LeaveSummaryReport;
import com.ems.reporting.dto.MonthlyEmployeeGrowthDto;
import com.ems.reporting.dto.MonthlyEmployeeGrowthReport;
import com.ems.reporting.dto.MonthlyLeaveReport;
import com.ems.reporting.dto.MonthlyLeaveStatDto;
import com.ems.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReportingService {

    private final EmployeeRepository employeeRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final LeaveMapper leaveMapper;

    public EmployeeSummaryReport getEmployeeSummary() {
        Map<EmploymentStatus, Long> counts = new EnumMap<>(EmploymentStatus.class);
        for (Object[] row : employeeRepository.countEmployeesByStatus()) {
            counts.put((EmploymentStatus) row[0], toLong(row[1]));
        }

        long active = counts.getOrDefault(EmploymentStatus.ACTIVE, 0L);
        long onLeave = counts.getOrDefault(EmploymentStatus.ON_LEAVE, 0L);
        long inactive = counts.getOrDefault(EmploymentStatus.INACTIVE, 0L)
                + counts.getOrDefault(EmploymentStatus.RESIGNED, 0L)
                + counts.getOrDefault(EmploymentStatus.TERMINATED, 0L);
        long total = active + onLeave + inactive;

        return new EmployeeSummaryReport(total, active, inactive, onLeave);
    }

    public List<DepartmentEmployeeCountDto> getEmployeeCountsByDepartment() {
        return employeeRepository.countEmployeesByDepartment().stream()
                .map(row -> new DepartmentEmployeeCountDto(
                        toLong(row[0]),
                        (String) row[1],
                        (String) row[2],
                        (Boolean) row[3],
                        toLong(row[4]),
                        toLong(row[5])
                ))
                .toList();
    }

    public LeaveSummaryReport getLeaveSummary() {
        Map<LeaveStatus, Long> counts = new EnumMap<>(LeaveStatus.class);
        for (Object[] row : leaveRequestRepository.countLeaveRequestsByStatus()) {
            counts.put((LeaveStatus) row[0], toLong(row[1]));
        }

        long pending = counts.getOrDefault(LeaveStatus.PENDING, 0L);
        long approved = counts.getOrDefault(LeaveStatus.APPROVED, 0L);
        long rejected = counts.getOrDefault(LeaveStatus.REJECTED, 0L);
        long cancelled = counts.getOrDefault(LeaveStatus.CANCELLED, 0L);
        long total = pending + approved + rejected + cancelled;

        return new LeaveSummaryReport(total, pending, approved, rejected, cancelled);
    }

    public MonthlyLeaveReport getMonthlyLeaveStats(Integer year) {
        int targetYear = year != null ? year : LocalDate.now().getYear();
        if (targetYear < 2000 || targetYear > 2100) {
            throw new BusinessRuleException("Year must be between 2000 and 2100");
        }

        List<MonthlyLeaveStatDto> months = leaveRequestRepository.findMonthlyLeaveStatsByYear(targetYear).stream()
                .map(row -> new MonthlyLeaveStatDto(
                        toInt(row[0]),
                        toLong(row[1]),
                        toLong(row[2]),
                        toLong(row[3]),
                        toLong(row[4]),
                        toBigDecimal(row[5])
                ))
                .toList();

        return new MonthlyLeaveReport(targetYear, months);
    }

    public MonthlyEmployeeGrowthReport getMonthlyEmployeeGrowth(Integer year) {
        int targetYear = year != null ? year : LocalDate.now().getYear();
        if (targetYear < 2000 || targetYear > 2100) {
            throw new BusinessRuleException("Year must be between 2000 and 2100");
        }

        long baseline = employeeRepository.countEmployeesJoinedBeforeYear(targetYear);
        Map<Integer, Long> hiresByMonth = new HashMap<>();
        for (Object[] row : employeeRepository.countNewHiresByMonthInYear(targetYear)) {
            hiresByMonth.put(toInt(row[0]), toLong(row[1]));
        }

        List<MonthlyEmployeeGrowthDto> months = new ArrayList<>(12);
        long cumulative = baseline;
        for (int m = 1; m <= 12; m++) {
            long newHires = hiresByMonth.getOrDefault(m, 0L);
            cumulative += newHires;
            months.add(new MonthlyEmployeeGrowthDto(m, newHires, cumulative));
        }
        return new MonthlyEmployeeGrowthReport(targetYear, months);
    }

    public PageResponse<LeaveRequestResponse> getEmployeeLeaveHistory(
            Long employeeId,
            CustomUserDetails principal,
            Pageable pageable
    ) {
        Employee employee = employeeRepository.findWithDetailsById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found with id: " + employeeId));

        boolean isPrivileged = principal.hasRole(RoleName.ROLE_ADMIN.name())
                || principal.hasRole(RoleName.ROLE_HR.name());
        boolean isOwner = employee.getUser() != null
                && employee.getUser().getId().equals(principal.getUserId());

        if (!isPrivileged && !isOwner) {
            throw new ForbiddenOperationException("You can only view your own leave history report");
        }

        return PageResponse.from(
                leaveRequestRepository.findByEmployeeIdOrderByAppliedAtDesc(employeeId, pageable),
                leaveMapper::toResponse
        );
    }

    private long toLong(Object value) {
        return value == null ? 0L : ((Number) value).longValue();
    }

    private int toInt(Object value) {
        return value == null ? 0 : ((Number) value).intValue();
    }

    private BigDecimal toBigDecimal(Object value) {
        if (value == null) {
            return BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
        }
        if (value instanceof BigDecimal bd) {
            return bd.setScale(1, RoundingMode.HALF_UP);
        }
        return BigDecimal.valueOf(((Number) value).doubleValue()).setScale(1, RoundingMode.HALF_UP);
    }
}

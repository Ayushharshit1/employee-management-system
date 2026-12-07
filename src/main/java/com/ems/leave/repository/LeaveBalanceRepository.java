package com.ems.leave.repository;

import com.ems.enums.LeaveType;
import com.ems.leave.entity.LeaveBalance;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LeaveBalanceRepository extends JpaRepository<LeaveBalance, Long> {

    Optional<LeaveBalance> findByEmployeeIdAndLeaveTypeAndLeaveYear(
            Long employeeId,
            LeaveType leaveType,
            Integer leaveYear
    );

    List<LeaveBalance> findByEmployeeIdAndLeaveYearOrderByLeaveTypeAsc(
            Long employeeId,
            Integer leaveYear
    );
}

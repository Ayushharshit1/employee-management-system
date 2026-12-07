package com.ems.leave.mapper;

import com.ems.employee.entity.Employee;
import com.ems.leave.dto.LeaveBalanceResponse;
import com.ems.leave.dto.LeaveRequestResponse;
import com.ems.leave.entity.LeaveBalance;
import com.ems.leave.entity.LeaveRequest;
import com.ems.user.entity.User;
import org.springframework.stereotype.Component;

@Component
public class LeaveMapper {

    public LeaveRequestResponse toResponse(LeaveRequest request) {
        Employee employee = request.getEmployee();
        User reviewer = request.getReviewedBy();

        return new LeaveRequestResponse(
                request.getId(),
                employee.getId(),
                employee.getEmployeeCode(),
                employee.getFirstName() + " " + employee.getLastName(),
                request.getLeaveType(),
                request.getStartDate(),
                request.getEndDate(),
                request.getNumberOfDays(),
                request.getReason(),
                request.getStatus(),
                reviewer != null ? reviewer.getId() : null,
                reviewer != null ? reviewer.getEmail() : null,
                request.getReviewerComment(),
                request.getAppliedAt(),
                request.getReviewedAt()
        );
    }

    public LeaveBalanceResponse toBalanceResponse(LeaveBalance balance) {
        return new LeaveBalanceResponse(
                balance.getLeaveType(),
                balance.getLeaveYear(),
                balance.getAllocatedDays(),
                balance.getUsedDays(),
                balance.getRemainingDays()
        );
    }
}

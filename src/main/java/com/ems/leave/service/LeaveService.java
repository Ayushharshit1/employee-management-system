package com.ems.leave.service;

import com.ems.audit.service.AuditService;
import com.ems.common.PageResponse;
import com.ems.config.AppProperties;
import com.ems.employee.entity.Employee;
import com.ems.employee.repository.EmployeeRepository;
import com.ems.enums.AuditAction;
import com.ems.enums.EmploymentStatus;
import com.ems.enums.LeaveStatus;
import com.ems.enums.LeaveType;
import com.ems.enums.RoleName;
import com.ems.exception.BusinessRuleException;
import com.ems.exception.ForbiddenOperationException;
import com.ems.exception.ResourceNotFoundException;
import com.ems.leave.dto.AllocateLeaveBalanceRequest;
import com.ems.leave.dto.ApplyLeaveRequest;
import com.ems.leave.dto.LeaveBalanceResponse;
import com.ems.leave.dto.LeaveRequestResponse;
import com.ems.leave.dto.LeaveReviewRequest;
import com.ems.leave.entity.LeaveBalance;
import com.ems.leave.entity.LeaveRequest;
import com.ems.leave.mapper.LeaveMapper;
import com.ems.leave.repository.LeaveBalanceRepository;
import com.ems.leave.repository.LeaveRequestRepository;
import com.ems.security.CustomUserDetails;
import com.ems.user.entity.User;
import com.ems.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class LeaveService {

    private static final List<LeaveStatus> ACTIVE_LEAVE_STATUSES =
            List.of(LeaveStatus.PENDING, LeaveStatus.APPROVED);
    private static final List<LeaveType> PAID_LEAVE_TYPES =
            List.of(LeaveType.CASUAL, LeaveType.SICK, LeaveType.EARNED);

    private final LeaveRequestRepository leaveRequestRepository;
    private final LeaveBalanceRepository leaveBalanceRepository;
    private final EmployeeRepository employeeRepository;
    private final UserRepository userRepository;
    private final LeavePolicyCalculator policyCalculator;
    private final LeaveMapper leaveMapper;
    private final AppProperties appProperties;
    private final AuditService auditService;

    @Transactional
    public LeaveRequestResponse applyLeave(Long userId, ApplyLeaveRequest request) {
        Employee employee = getEmployeeByUserIdOrThrow(userId);
        if (employee.getEmploymentStatus() != EmploymentStatus.ACTIVE) {
            throw new BusinessRuleException("Only active employees can submit leave requests");
        }

        policyCalculator.validateDates(request.startDate(), request.endDate(), LocalDate.now());
        BigDecimal numberOfDays = policyCalculator.calculateDays(request.startDate(), request.endDate());

        boolean overlaps = leaveRequestRepository.existsOverlappingLeave(
                employee.getId(), ACTIVE_LEAVE_STATUSES, request.startDate(), request.endDate()
        );
        if (overlaps) {
            throw new BusinessRuleException("You already have a pending or approved leave overlapping these dates");
        }

        if (request.leaveType() != LeaveType.UNPAID) {
            int leaveYear = request.startDate().getYear();
            LeaveBalance balance = getOrInitializeBalance(employee, request.leaveType(), leaveYear);
            ensureSufficientBalance(balance, numberOfDays);
        }

        LeaveRequest leaveRequest = new LeaveRequest();
        leaveRequest.setEmployee(employee);
        leaveRequest.setLeaveType(request.leaveType());
        leaveRequest.setStartDate(request.startDate());
        leaveRequest.setEndDate(request.endDate());
        leaveRequest.setNumberOfDays(numberOfDays);
        leaveRequest.setReason(request.reason().trim());
        leaveRequest.setStatus(LeaveStatus.PENDING);

        LeaveRequest saved = leaveRequestRepository.save(leaveRequest);
        auditService.recordCurrentActor(
                AuditAction.LEAVE_APPLIED,
                "LEAVE_REQUEST",
                saved.getId(),
                "Applied " + saved.getLeaveType() + " leave for " + saved.getNumberOfDays() + " day(s)"
        );
        return leaveMapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<LeaveRequestResponse> getMyLeaveRequests(Long userId, Pageable pageable) {
        Employee employee = getEmployeeByUserIdOrThrow(userId);
        return PageResponse.from(
                leaveRequestRepository.findByEmployeeIdOrderByAppliedAtDesc(employee.getId(), pageable),
                leaveMapper::toResponse
        );
    }

    @Transactional
    public List<LeaveBalanceResponse> getMyLeaveBalances(Long userId, Integer year) {
        Employee employee = getEmployeeByUserIdOrThrow(userId);
        int targetYear = resolveAndValidateYear(year);

        for (LeaveType paidType : PAID_LEAVE_TYPES) {
            getOrInitializeBalance(employee, paidType, targetYear);
        }

        return leaveBalanceRepository.findByEmployeeIdAndLeaveYearOrderByLeaveTypeAsc(employee.getId(), targetYear)
                .stream()
                .map(leaveMapper::toBalanceResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<LeaveRequestResponse> getPendingRequests(Pageable pageable) {
        return PageResponse.from(
                leaveRequestRepository.findByStatusOrderByAppliedAtAsc(LeaveStatus.PENDING, pageable),
                leaveMapper::toResponse
        );
    }

    @Transactional(readOnly = true)
    public PageResponse<LeaveRequestResponse> getAllLeaveRequests(LeaveStatus status, Pageable pageable) {
        return PageResponse.from(
                status != null
                        ? leaveRequestRepository.findByStatusOrderByAppliedAtDesc(status, pageable)
                        : leaveRequestRepository.findAllByOrderByAppliedAtDesc(pageable),
                leaveMapper::toResponse
        );
    }

    @Transactional
    public List<LeaveBalanceResponse> getEmployeeLeaveBalances(Long employeeId, Integer year) {
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found with id: " + employeeId));
        int targetYear = resolveAndValidateYear(year);

        for (LeaveType paidType : PAID_LEAVE_TYPES) {
            getOrInitializeBalance(employee, paidType, targetYear);
        }

        return leaveBalanceRepository.findByEmployeeIdAndLeaveYearOrderByLeaveTypeAsc(employee.getId(), targetYear)
                .stream()
                .map(leaveMapper::toBalanceResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public LeaveRequestResponse getLeaveRequestById(Long id, CustomUserDetails principal) {
        LeaveRequest leaveRequest = leaveRequestRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Leave request not found with id: " + id));

        boolean isPrivileged = principal.hasRole(RoleName.ROLE_ADMIN.name())
                || principal.hasRole(RoleName.ROLE_HR.name());
        boolean isOwner = isOwner(leaveRequest, principal.getUserId());

        if (!isPrivileged && !isOwner) {
            throw new ForbiddenOperationException("You cannot view another employee's leave request");
        }

        return leaveMapper.toResponse(leaveRequest);
    }

    @Transactional
    public LeaveRequestResponse approveLeave(Long leaveRequestId, Long reviewerUserId, LeaveReviewRequest review) {
        LeaveRequest leaveRequest = findRequestForReview(leaveRequestId, reviewerUserId);
        User reviewer = userRepository.findById(reviewerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Reviewer user not found"));

        if (leaveRequest.getLeaveType() != LeaveType.UNPAID) {
            int leaveYear = leaveRequest.getStartDate().getYear();
            LeaveBalance balance = getOrInitializeBalance(
                    leaveRequest.getEmployee(),
                    leaveRequest.getLeaveType(),
                    leaveYear
            );
            ensureSufficientBalance(balance, leaveRequest.getNumberOfDays());

            balance.setUsedDays(balance.getUsedDays().add(leaveRequest.getNumberOfDays()));
            balance.setRemainingDays(balance.getRemainingDays().subtract(leaveRequest.getNumberOfDays()));
            leaveBalanceRepository.save(balance);
        }

        leaveRequest.setStatus(LeaveStatus.APPROVED);
        leaveRequest.setReviewedBy(reviewer);
        leaveRequest.setReviewerComment(extractComment(review));
        leaveRequest.setReviewedAt(Instant.now());

        LeaveRequest saved = leaveRequestRepository.save(leaveRequest);
        auditService.record(
                reviewer.getId(),
                reviewer.getEmail(),
                AuditAction.LEAVE_APPROVED,
                "LEAVE_REQUEST",
                saved.getId(),
                "Approved " + saved.getLeaveType() + " leave (" + saved.getNumberOfDays() + " day(s))"
        );
        return leaveMapper.toResponse(saved);
    }

    @Transactional
    public LeaveRequestResponse rejectLeave(Long leaveRequestId, Long reviewerUserId, LeaveReviewRequest review) {
        LeaveRequest leaveRequest = findRequestForReview(leaveRequestId, reviewerUserId);
        User reviewer = userRepository.findById(reviewerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Reviewer user not found"));

        leaveRequest.setStatus(LeaveStatus.REJECTED);
        leaveRequest.setReviewedBy(reviewer);
        leaveRequest.setReviewerComment(extractComment(review));
        leaveRequest.setReviewedAt(Instant.now());

        LeaveRequest saved = leaveRequestRepository.save(leaveRequest);
        auditService.record(
                reviewer.getId(),
                reviewer.getEmail(),
                AuditAction.LEAVE_REJECTED,
                "LEAVE_REQUEST",
                saved.getId(),
                "Rejected " + saved.getLeaveType() + " leave request"
        );
        return leaveMapper.toResponse(saved);
    }

    @Transactional
    public LeaveRequestResponse cancelLeave(Long leaveRequestId, Long actorUserId) {
        LeaveRequest leaveRequest = leaveRequestRepository.findWithDetailsById(leaveRequestId)
                .orElseThrow(() -> new ResourceNotFoundException("Leave request not found with id: " + leaveRequestId));

        if (!isOwner(leaveRequest, actorUserId)) {
            throw new ForbiddenOperationException("You can only cancel your own leave requests");
        }

        if (leaveRequest.getStatus() != LeaveStatus.PENDING) {
            throw new BusinessRuleException("Only pending leave requests can be cancelled");
        }

        leaveRequest.setStatus(LeaveStatus.CANCELLED);
        LeaveRequest saved = leaveRequestRepository.save(leaveRequest);
        auditService.recordCurrentActor(
                AuditAction.LEAVE_CANCELLED,
                "LEAVE_REQUEST",
                saved.getId(),
                "Cancelled pending leave request"
        );
        return leaveMapper.toResponse(saved);
    }

    @Transactional
    public LeaveBalanceResponse allocateLeaveBalance(AllocateLeaveBalanceRequest request) {
        if (request.leaveType() == LeaveType.UNPAID) {
            throw new BusinessRuleException("Unpaid leave does not maintain a paid balance quota");
        }

        Employee employee = employeeRepository.findById(request.employeeId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found with id: " + request.employeeId()));

        LeaveBalance balance = leaveBalanceRepository
                .findByEmployeeIdAndLeaveTypeAndLeaveYear(employee.getId(), request.leaveType(), request.leaveYear())
                .orElseGet(() -> {
                    LeaveBalance created = new LeaveBalance();
                    created.setEmployee(employee);
                    created.setLeaveType(request.leaveType());
                    created.setLeaveYear(request.leaveYear());
                    created.setUsedDays(BigDecimal.ZERO);
                    return created;
                });

        BigDecimal newRemaining = request.allocatedDays().subtract(balance.getUsedDays());
        if (!appProperties.getLeave().isAllowNegativeBalance() && newRemaining.compareTo(BigDecimal.ZERO) < 0) {
            throw new BusinessRuleException("Allocated days cannot be less than already used days (" + balance.getUsedDays() + ")");
        }

        balance.setAllocatedDays(request.allocatedDays());
        balance.setRemainingDays(newRemaining);
        return leaveMapper.toBalanceResponse(leaveBalanceRepository.save(balance));
    }

    private LeaveRequest findRequestForReview(Long leaveRequestId, Long reviewerUserId) {
        LeaveRequest leaveRequest = leaveRequestRepository.findWithDetailsById(leaveRequestId)
                .orElseThrow(() -> new ResourceNotFoundException("Leave request not found with id: " + leaveRequestId));

        if (leaveRequest.getStatus() != LeaveStatus.PENDING) {
            throw new BusinessRuleException("Only pending leave requests can be reviewed (current status: " + leaveRequest.getStatus() + ")");
        }

        if (isOwner(leaveRequest, reviewerUserId)) {
            throw new ForbiddenOperationException("Employees cannot approve or reject their own leave requests");
        }
        return leaveRequest;
    }

    private LeaveBalance getOrInitializeBalance(Employee employee, LeaveType leaveType, int year) {
        return leaveBalanceRepository.findByEmployeeIdAndLeaveTypeAndLeaveYear(employee.getId(), leaveType, year)
                .orElseGet(() -> {
                    BigDecimal quota = policyCalculator.defaultQuota(leaveType);
                    LeaveBalance balance = new LeaveBalance();
                    balance.setEmployee(employee);
                    balance.setLeaveType(leaveType);
                    balance.setLeaveYear(year);
                    balance.setAllocatedDays(quota);
                    balance.setUsedDays(BigDecimal.ZERO);
                    balance.setRemainingDays(quota);
                    return leaveBalanceRepository.save(balance);
                });
    }

    private void ensureSufficientBalance(LeaveBalance balance, BigDecimal requestedDays) {
        if (!appProperties.getLeave().isAllowNegativeBalance()
                && balance.getRemainingDays().compareTo(requestedDays) < 0) {
            throw new BusinessRuleException(
                    "Insufficient " + balance.getLeaveType() + " leave balance. Available: "
                            + balance.getRemainingDays() + " day(s), requested: " + requestedDays + " day(s)"
            );
        }
    }

    private Employee getEmployeeByUserIdOrThrow(Long userId) {
        return employeeRepository.findWithDetailsByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("No employee profile is linked to your account"));
    }

    private boolean isOwner(LeaveRequest leaveRequest, Long userId) {
        return leaveRequest.getEmployee().getUser() != null
                && leaveRequest.getEmployee().getUser().getId().equals(userId);
    }

    private int resolveAndValidateYear(Integer year) {
        int targetYear = year != null ? year : LocalDate.now().getYear();
        if (targetYear < 2000 || targetYear > 2100) {
            throw new BusinessRuleException("Year must be between 2000 and 2100");
        }
        return targetYear;
    }

    private String extractComment(LeaveReviewRequest review) {
        if (review == null || review.comment() == null) {
            return null;
        }
        String trimmed = review.comment().trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}

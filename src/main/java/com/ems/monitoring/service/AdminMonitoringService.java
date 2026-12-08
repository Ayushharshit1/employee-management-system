package com.ems.monitoring.service;

import com.ems.accessrequest.repository.AccessRequestRepository;
import com.ems.audit.dto.AuditLogResponse;
import com.ems.audit.repository.AuditLogRepository;
import com.ems.audit.service.AuditService;
import com.ems.common.PageResponse;
import com.ems.enums.AccessRequestStatus;
import com.ems.enums.AuditAction;
import com.ems.enums.RoleName;
import com.ems.exception.ResourceNotFoundException;
import com.ems.monitoring.dto.AdminUserActivityDetailResponse;
import com.ems.monitoring.dto.MonitoringSummaryResponse;
import com.ems.user.dto.UserResponse;
import com.ems.user.entity.User;
import com.ems.user.mapper.UserMapper;
import com.ems.user.repository.UserRepository;
import com.ems.user.repository.UserSpecification;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.List;

/**
 * Provides administrator-only monitoring metrics, login timelines, and per-user activity histories.
 */
@Service
@RequiredArgsConstructor
public class AdminMonitoringService {

    private static final List<AuditAction> ALL_LOGIN_ACTIONS = List.of(
            AuditAction.USER_LOGIN_SUCCESS,
            AuditAction.USER_LOGIN,
            AuditAction.USER_LOGIN_FAILURE,
            AuditAction.USER_LOGOUT
    );

    private static final List<AuditAction> SUCCESS_LOGIN_ACTIONS = List.of(
            AuditAction.USER_LOGIN_SUCCESS,
            AuditAction.USER_LOGIN
    );

    private final UserRepository userRepository;
    private final AccessRequestRepository accessRequestRepository;
    private final AuditLogRepository auditLogRepository;
    private final AuditService auditService;
    private final UserMapper userMapper;

    @Transactional(readOnly = true)
    public MonitoringSummaryResponse getSummary() {
        Instant since24h = Instant.now().minus(24, ChronoUnit.HOURS);
        long totalUsers = userRepository.count();
        long activeUsers = userRepository.countByActiveTrue();
        long deactivatedUsers = userRepository.countByActiveFalse();
        long pendingRequests = accessRequestRepository.countByStatus(AccessRequestStatus.PENDING);
        long recentSuccess = auditLogRepository.countByActionAndCreatedAtAfter(AuditAction.USER_LOGIN_SUCCESS, since24h)
                + auditLogRepository.countByActionAndCreatedAtAfter(AuditAction.USER_LOGIN, since24h);
        long recentFailures = auditLogRepository.countByActionAndCreatedAtAfter(AuditAction.USER_LOGIN_FAILURE, since24h);

        return new MonitoringSummaryResponse(
                totalUsers,
                activeUsers,
                deactivatedUsers,
                pendingRequests,
                recentSuccess,
                recentFailures
        );
    }

    @Transactional(readOnly = true)
    public PageResponse<UserResponse> getMonitoredUsers(
            String email,
            RoleName role,
            Boolean active,
            Instant from,
            Instant to,
            Pageable pageable
    ) {
        Pageable sorted = pageable.getSort().isSorted()
                ? pageable
                : PageRequest.of(
                        pageable.getPageNumber(),
                        pageable.getPageSize(),
                        Sort.by(Sort.Order.desc("lastLoginAt"), Sort.Order.desc("createdAt"))
                );
        Page<User> page = userRepository.findAll(
                UserSpecification.withFilters(email, role, active, from, to),
                sorted
        );
        return PageResponse.from(page, userMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public AdminUserActivityDetailResponse getUserDetail(Long userId) {
        User user = userRepository.findWithRolesById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        PageResponse<AuditLogResponse> recent = auditService.searchMonitoringLogs(
                null,
                null,
                null,
                null,
                userId,
                user.getEmail(),
                null,
                null,
                PageRequest.of(0, 50, Sort.by(Sort.Direction.DESC, "createdAt"))
        );

        return new AdminUserActivityDetailResponse(userMapper.toResponse(user), recent.content());
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> getLoginActivity(
            String email,
            RoleName role,
            String outcome,
            Instant from,
            Instant to,
            Pageable pageable
    ) {
        Collection<AuditAction> actions = resolveLoginActions(outcome);
        Collection<String> roleEmails = resolveEmailsForRole(role);

        return auditService.searchMonitoringLogs(
                null,
                actions,
                email,
                roleEmails,
                null,
                null,
                from,
                to,
                pageable
        );
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> getUserActivity(
            String email,
            RoleName role,
            AuditAction action,
            Instant from,
            Instant to,
            Pageable pageable
    ) {
        Collection<String> roleEmails = resolveEmailsForRole(role);
        return auditService.searchMonitoringLogs(
                action,
                null,
                email,
                roleEmails,
                null,
                null,
                from,
                to,
                pageable
        );
    }

    private Collection<AuditAction> resolveLoginActions(String outcome) {
        if (outcome == null || outcome.isBlank() || "ALL".equalsIgnoreCase(outcome)) {
            return ALL_LOGIN_ACTIONS;
        }
        if ("SUCCESS".equalsIgnoreCase(outcome)) {
            return SUCCESS_LOGIN_ACTIONS;
        }
        if ("FAILURE".equalsIgnoreCase(outcome)) {
            return List.of(AuditAction.USER_LOGIN_FAILURE);
        }
        if ("LOGOUT".equalsIgnoreCase(outcome)) {
            return List.of(AuditAction.USER_LOGOUT);
        }
        return ALL_LOGIN_ACTIONS;
    }

    private Collection<String> resolveEmailsForRole(RoleName role) {
        if (role == null) {
            return null;
        }
        return userRepository.findByRoles_Name(role).stream()
                .map(user -> user.getEmail().toLowerCase())
                .toList();
    }
}

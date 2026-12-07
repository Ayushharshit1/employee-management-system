package com.ems.employee.service;

import com.ems.audit.service.AuditService;
import com.ems.auth.service.RefreshTokenService;
import com.ems.common.PageResponse;
import com.ems.department.entity.Department;
import com.ems.department.repository.DepartmentRepository;
import com.ems.employee.dto.CreateEmployeeRequest;
import com.ems.employee.dto.EmployeeLinkStatusDto;
import com.ems.employee.dto.EmployeeResponse;
import com.ems.employee.dto.UpdateEmployeeRequest;
import com.ems.employee.dto.UpdateOwnProfileRequest;
import com.ems.employee.entity.Employee;
import com.ems.employee.mapper.EmployeeMapper;
import com.ems.employee.repository.EmployeeRepository;
import com.ems.employee.spec.EmployeeSpecification;
import com.ems.enums.AuditAction;
import com.ems.enums.EmploymentStatus;
import com.ems.enums.RoleName;
import com.ems.exception.BusinessRuleException;
import com.ems.exception.DuplicateResourceException;
import com.ems.exception.ForbiddenOperationException;
import com.ems.exception.ResourceNotFoundException;
import com.ems.security.CustomUserDetails;
import com.ems.user.entity.User;
import com.ems.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

@Service
@RequiredArgsConstructor
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final RefreshTokenService refreshTokenService;
    private final EmployeeMapper employeeMapper;
    private final AuditService auditService;

    @Transactional
    public EmployeeResponse createEmployee(CreateEmployeeRequest request) {
        String code = request.employeeCode().trim().toUpperCase();
        String email = request.email().trim().toLowerCase();

        if (employeeRepository.existsByEmployeeCodeIgnoreCase(code)) {
            throw new DuplicateResourceException("Employee code already exists: " + code);
        }
        if (employeeRepository.existsByEmailIgnoreCase(email)) {
            throw new DuplicateResourceException("Employee email already exists: " + email);
        }
        validateDates(request.dateOfBirth(), request.dateOfJoining());

        Department department = loadActiveDepartment(request.departmentId());
        User linkedUser = resolveUserLink(request.userId(), null);

        Employee employee = new Employee();
        applyFields(
                employee,
                code,
                request.firstName(),
                request.lastName(),
                email,
                request.phone(),
                request.dateOfBirth(),
                request.dateOfJoining(),
                request.designation(),
                department,
                request.employmentStatus() != null ? request.employmentStatus() : EmploymentStatus.ACTIVE,
                request.address(),
                linkedUser
        );

        Employee saved = employeeRepository.save(employee);
        auditService.recordCurrentActor(
                AuditAction.EMPLOYEE_CREATED,
                "EMPLOYEE",
                saved.getId(),
                "Created employee " + saved.getEmployeeCode() + " in department " + department.getDepartmentCode()
        );
        return employeeMapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public EmployeeResponse getEmployeeById(Long id, CustomUserDetails principal) {
        Employee employee = employeeRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found with id: " + id));

        boolean isPrivileged = principal.hasRole(RoleName.ROLE_ADMIN.name())
                || principal.hasRole(RoleName.ROLE_HR.name());
        boolean isOwner = employee.getUser() != null
                && employee.getUser().getId().equals(principal.getUserId());

        if (!isPrivileged && !isOwner) {
            throw new ForbiddenOperationException("You can only view your own employee profile");
        }

        return employeeMapper.toResponse(employee);
    }

    @Transactional(readOnly = true)
    public EmployeeResponse getOwnProfile(Long userId) {
        Employee employee = employeeRepository.findWithDetailsByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("No employee profile is linked to your account"));
        return employeeMapper.toResponse(employee);
    }

    @Transactional(readOnly = true)
    public EmployeeLinkStatusDto getOwnLinkStatus(Long userId) {
        return employeeRepository.findWithDetailsByUserId(userId)
                .map(emp -> new EmployeeLinkStatusDto(true, emp.getId()))
                .orElseGet(() -> new EmployeeLinkStatusDto(false, null));
    }

    @Transactional(readOnly = true)
    public PageResponse<EmployeeResponse> searchEmployees(
            String search,
            Long departmentId,
            String designation,
            EmploymentStatus status,
            Pageable pageable
    ) {
        Page<Employee> page = employeeRepository.findAll(
                EmployeeSpecification.withFilters(search, departmentId, designation, status),
                pageable
        );
        return PageResponse.from(page, employeeMapper::toResponse);
    }

    @Transactional
    public EmployeeResponse updateEmployee(Long id, UpdateEmployeeRequest request) {
        Employee employee = employeeRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found with id: " + id));

        String code = request.employeeCode().trim().toUpperCase();
        String email = request.email().trim().toLowerCase();

        if (employeeRepository.existsByEmployeeCodeIgnoreCaseAndIdNot(code, id)) {
            throw new DuplicateResourceException("Employee code already exists: " + code);
        }
        if (employeeRepository.existsByEmailIgnoreCaseAndIdNot(email, id)) {
            throw new DuplicateResourceException("Employee email already exists: " + email);
        }
        validateDates(request.dateOfBirth(), request.dateOfJoining());

        Department department = loadActiveDepartment(request.departmentId());
        User linkedUser = resolveUserLink(request.userId(), id);

        applyFields(
                employee,
                code,
                request.firstName(),
                request.lastName(),
                email,
                request.phone(),
                request.dateOfBirth(),
                request.dateOfJoining(),
                request.designation(),
                department,
                request.employmentStatus(),
                request.address(),
                linkedUser
        );

        Employee saved = employeeRepository.save(employee);
        auditService.recordCurrentActor(
                AuditAction.EMPLOYEE_UPDATED,
                "EMPLOYEE",
                saved.getId(),
                "Updated employee " + saved.getEmployeeCode()
        );
        return employeeMapper.toResponse(saved);
    }

    @Transactional
    public EmployeeResponse updateOwnProfile(Long userId, UpdateOwnProfileRequest request) {
        Employee employee = employeeRepository.findWithDetailsByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("No employee profile is linked to your account"));

        employee.setPhone(request.phone().trim());
        employee.setAddress(request.address() != null ? request.address().trim() : null);

        Employee saved = employeeRepository.save(employee);
        auditService.recordCurrentActor(
                AuditAction.EMPLOYEE_UPDATED,
                "EMPLOYEE",
                saved.getId(),
                "Employee updated own contact details"
        );
        return employeeMapper.toResponse(saved);
    }

    @Transactional
    public EmployeeResponse deactivateEmployee(Long id, Long actorUserId) {
        return deactivateEmployee(id, actorUserId, true);
    }

    @Transactional
    public EmployeeResponse deactivateEmployee(Long id, Long actorUserId, boolean actorIsAdmin) {
        Employee employee = employeeRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found with id: " + id));

        User linkedUser = employee.getUser();
        if (linkedUser != null && linkedUser.getId().equals(actorUserId)) {
            throw new BusinessRuleException("You cannot deactivate your own employee record");
        }
        if (linkedUser != null && !actorIsAdmin && linkedUser.getRoles().stream()
                .anyMatch(role -> role.getName() == RoleName.ROLE_ADMIN)) {
            throw new ForbiddenOperationException("Only administrators can deactivate an employee linked to an ADMIN account");
        }

        employee.setEmploymentStatus(EmploymentStatus.INACTIVE);

        if (linkedUser != null && linkedUser.isActive()) {
            linkedUser.setActive(false);
            linkedUser.setTokenVersion(linkedUser.getTokenVersion() + 1);
            userRepository.save(linkedUser);
            refreshTokenService.revokeAllForUser(linkedUser.getId());
        }

        Employee saved = employeeRepository.save(employee);
        auditService.recordCurrentActor(
                AuditAction.EMPLOYEE_DEACTIVATED,
                "EMPLOYEE",
                saved.getId(),
                "Deactivated employee " + saved.getEmployeeCode()
        );
        return employeeMapper.toResponse(saved);
    }

    private void validateDates(LocalDate dateOfBirth, LocalDate dateOfJoining) {
        if (!dateOfJoining.isAfter(dateOfBirth)) {
            throw new BusinessRuleException("Date of joining must be after date of birth");
        }
    }

    private Department loadActiveDepartment(Long departmentId) {
        Department department = departmentRepository.findById(departmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found with id: " + departmentId));
        if (!department.isActive()) {
            throw new BusinessRuleException("Cannot assign an employee to an inactive department");
        }
        return department;
    }

    private User resolveUserLink(Long userId, Long currentEmployeeId) {
        if (userId == null) {
            return null;
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        boolean alreadyLinked = currentEmployeeId == null
                ? employeeRepository.existsByUserId(userId)
                : employeeRepository.existsByUserIdAndIdNot(userId, currentEmployeeId);
        if (alreadyLinked) {
            throw new DuplicateResourceException("User account is already linked to another employee");
        }
        return user;
    }

    private void applyFields(
            Employee employee,
            String code,
            String firstName,
            String lastName,
            String email,
            String phone,
            LocalDate dateOfBirth,
            LocalDate dateOfJoining,
            String designation,
            Department department,
            EmploymentStatus status,
            String address,
            User linkedUser
    ) {
        employee.setEmployeeCode(code);
        employee.setFirstName(firstName.trim());
        employee.setLastName(lastName.trim());
        employee.setEmail(email);
        employee.setPhone(phone.trim());
        employee.setDateOfBirth(dateOfBirth);
        employee.setDateOfJoining(dateOfJoining);
        employee.setDesignation(designation.trim());
        employee.setDepartment(department);
        employee.setEmploymentStatus(status);
        employee.setAddress(address != null ? address.trim() : null);
        employee.setUser(linkedUser);
    }
}

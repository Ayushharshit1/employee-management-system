package com.ems.department.service;

import com.ems.audit.service.AuditService;
import com.ems.common.PageResponse;
import com.ems.department.dto.CreateDepartmentRequest;
import com.ems.department.dto.DepartmentResponse;
import com.ems.department.dto.UpdateDepartmentRequest;
import com.ems.department.entity.Department;
import com.ems.department.mapper.DepartmentMapper;
import com.ems.department.repository.DepartmentRepository;
import com.ems.employee.dto.EmployeeResponse;
import com.ems.employee.entity.Employee;
import com.ems.employee.mapper.EmployeeMapper;
import com.ems.employee.repository.EmployeeRepository;
import com.ems.enums.AuditAction;
import com.ems.enums.EmploymentStatus;
import com.ems.exception.BusinessRuleException;
import com.ems.exception.DuplicateResourceException;
import com.ems.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class DepartmentService {

    private static final List<EmploymentStatus> ACTIVE_EMPLOYEE_STATUSES =
            List.of(EmploymentStatus.ACTIVE, EmploymentStatus.ON_LEAVE);

    private final DepartmentRepository departmentRepository;
    private final EmployeeRepository employeeRepository;
    private final DepartmentMapper departmentMapper;
    private final EmployeeMapper employeeMapper;
    private final AuditService auditService;

    @Transactional
    public DepartmentResponse createDepartment(CreateDepartmentRequest request) {
        String code = request.departmentCode().trim().toUpperCase();
        if (departmentRepository.existsByDepartmentCodeIgnoreCase(code)) {
            throw new DuplicateResourceException("Department code already exists: " + code);
        }

        Department department = new Department();
        department.setDepartmentName(request.departmentName().trim());
        department.setDepartmentCode(code);
        department.setDescription(trimToNull(request.description()));
        department.setActive(true);

        Department saved = departmentRepository.save(department);
        auditService.recordCurrentActor(
                AuditAction.DEPARTMENT_CREATED,
                "DEPARTMENT",
                saved.getId(),
                "Created department " + saved.getDepartmentCode()
        );
        return departmentMapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public DepartmentResponse getDepartmentById(Long id) {
        Department department = findDepartmentOrThrow(id);
        return departmentMapper.toResponse(department);
    }

    @Transactional(readOnly = true)
    public PageResponse<DepartmentResponse> listDepartments(boolean activeOnly, Pageable pageable) {
        Page<Department> page = activeOnly
                ? departmentRepository.findByActiveTrue(pageable)
                : departmentRepository.findAll(pageable);
        return PageResponse.from(page, departmentMapper::toResponse);
    }

    @Transactional
    public DepartmentResponse updateDepartment(Long id, UpdateDepartmentRequest request) {
        Department department = findDepartmentOrThrow(id);
        String code = request.departmentCode().trim().toUpperCase();

        if (departmentRepository.existsByDepartmentCodeIgnoreCaseAndIdNot(code, id)) {
            throw new DuplicateResourceException("Department code already exists: " + code);
        }

        if (Boolean.FALSE.equals(request.active()) && department.isActive()) {
            ensureNoActiveEmployees(id);
        }

        department.setDepartmentName(request.departmentName().trim());
        department.setDepartmentCode(code);
        department.setDescription(trimToNull(request.description()));
        department.setActive(request.active());

        Department saved = departmentRepository.save(department);
        auditService.recordCurrentActor(
                AuditAction.DEPARTMENT_UPDATED,
                "DEPARTMENT",
                saved.getId(),
                "Updated department " + saved.getDepartmentCode() + ", active=" + saved.isActive()
        );
        return departmentMapper.toResponse(saved);
    }

    @Transactional
    public DepartmentResponse deactivateDepartment(Long id) {
        Department department = findDepartmentOrThrow(id);
        if (!department.isActive()) {
            throw new BusinessRuleException("Department is already inactive");
        }

        ensureNoActiveEmployees(id);
        department.setActive(false);

        Department saved = departmentRepository.save(department);
        auditService.recordCurrentActor(
                AuditAction.DEPARTMENT_DEACTIVATED,
                "DEPARTMENT",
                saved.getId(),
                "Deactivated department " + saved.getDepartmentCode()
        );
        return departmentMapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<EmployeeResponse> getDepartmentEmployees(Long departmentId, Pageable pageable) {
        findDepartmentOrThrow(departmentId);
        return PageResponse.from(
                employeeRepository.findByDepartmentId(departmentId, pageable),
                employeeMapper::toResponse
        );
    }

    @Transactional
    public EmployeeResponse assignEmployeeToDepartment(Long departmentId, Long employeeId) {
        Department department = findDepartmentOrThrow(departmentId);
        if (!department.isActive()) {
            throw new BusinessRuleException("Cannot assign employees to an inactive department");
        }

        Employee employee = employeeRepository.findWithDetailsById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found with id: " + employeeId));

        employee.setDepartment(department);
        Employee saved = employeeRepository.save(employee);
        auditService.recordCurrentActor(
                AuditAction.EMPLOYEE_ASSIGNED_TO_DEPARTMENT,
                "EMPLOYEE",
                saved.getId(),
                "Assigned employee " + saved.getEmployeeCode() + " to department " + department.getDepartmentCode()
        );
        return employeeMapper.toResponse(saved);
    }

    private Department findDepartmentOrThrow(Long id) {
        return departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found with id: " + id));
    }

    private void ensureNoActiveEmployees(Long departmentId) {
        long activeCount = employeeRepository.countByDepartmentIdAndEmploymentStatusIn(
                departmentId, ACTIVE_EMPLOYEE_STATUSES
        );
        if (activeCount > 0) {
            throw new BusinessRuleException(
                    "Cannot deactivate department while " + activeCount + " active employee(s) are assigned to it"
            );
        }
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}

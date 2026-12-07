package com.ems.unit;

import com.ems.audit.service.AuditService;
import com.ems.department.dto.CreateDepartmentRequest;
import com.ems.department.dto.DepartmentResponse;
import com.ems.department.entity.Department;
import com.ems.department.mapper.DepartmentMapper;
import com.ems.department.repository.DepartmentRepository;
import com.ems.department.service.DepartmentService;
import com.ems.employee.mapper.EmployeeMapper;
import com.ems.employee.repository.EmployeeRepository;
import com.ems.enums.EmploymentStatus;
import com.ems.exception.BusinessRuleException;
import com.ems.exception.DuplicateResourceException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DepartmentServiceTest {

    @Mock
    private DepartmentRepository departmentRepository;

    @Mock
    private EmployeeRepository employeeRepository;

    @Mock
    private AuditService auditService;

    private DepartmentService departmentService;

    @BeforeEach
    void setUp() {
        departmentService = new DepartmentService(
                departmentRepository,
                employeeRepository,
                new DepartmentMapper(),
                new EmployeeMapper(),
                auditService
        );
    }

    @Test
    void createDepartmentNormalizesCodeToUppercase() {
        CreateDepartmentRequest request = new CreateDepartmentRequest(
                "Engineering",
                " eng ",
                "Core software engineering"
        );
        when(departmentRepository.existsByDepartmentCodeIgnoreCase("ENG")).thenReturn(false);
        when(departmentRepository.save(any(Department.class))).thenAnswer(inv -> {
            Department dept = inv.getArgument(0);
            dept.setId(1L);
            return dept;
        });

        DepartmentResponse response = departmentService.createDepartment(request);

        assertThat(response.departmentId()).isEqualTo(1L);
        assertThat(response.departmentCode()).isEqualTo("ENG");
        assertThat(response.active()).isTrue();
    }

    @Test
    void createDepartmentRejectsDuplicateCode() {
        CreateDepartmentRequest request = new CreateDepartmentRequest("Engineering", "ENG", null);
        when(departmentRepository.existsByDepartmentCodeIgnoreCase("ENG")).thenReturn(true);

        assertThatThrownBy(() -> departmentService.createDepartment(request))
                .isInstanceOf(DuplicateResourceException.class);
    }

    @Test
    void deactivateDepartmentFailsWhenActiveEmployeesExist() {
        Department dept = new Department();
        dept.setId(1L);
        dept.setDepartmentCode("ENG");
        dept.setActive(true);

        when(departmentRepository.findById(1L)).thenReturn(Optional.of(dept));
        when(employeeRepository.countByDepartmentIdAndEmploymentStatusIn(
                1L, List.of(EmploymentStatus.ACTIVE, EmploymentStatus.ON_LEAVE)
        )).thenReturn(2L);

        assertThatThrownBy(() -> departmentService.deactivateDepartment(1L))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("active employee");
    }

    @Test
    void deactivateDepartmentSucceedsWhenNoActiveEmployeesExist() {
        Department dept = new Department();
        dept.setId(1L);
        dept.setDepartmentName("Legacy Ops");
        dept.setDepartmentCode("LEG");
        dept.setActive(true);

        when(departmentRepository.findById(1L)).thenReturn(Optional.of(dept));
        when(employeeRepository.countByDepartmentIdAndEmploymentStatusIn(
                1L, List.of(EmploymentStatus.ACTIVE, EmploymentStatus.ON_LEAVE)
        )).thenReturn(0L);
        when(departmentRepository.save(any(Department.class))).thenAnswer(inv -> inv.getArgument(0));

        DepartmentResponse response = departmentService.deactivateDepartment(1L);

        assertThat(response.active()).isFalse();
    }
}

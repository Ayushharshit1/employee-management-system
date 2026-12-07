package com.ems.unit;

import com.ems.audit.service.AuditService;
import com.ems.auth.service.RefreshTokenService;
import com.ems.department.entity.Department;
import com.ems.department.repository.DepartmentRepository;
import com.ems.employee.dto.CreateEmployeeRequest;
import com.ems.employee.dto.EmployeeResponse;
import com.ems.employee.entity.Employee;
import com.ems.employee.mapper.EmployeeMapper;
import com.ems.employee.repository.EmployeeRepository;
import com.ems.employee.service.EmployeeService;
import com.ems.enums.EmploymentStatus;
import com.ems.enums.RoleName;
import com.ems.exception.BusinessRuleException;
import com.ems.exception.DuplicateResourceException;
import com.ems.exception.ForbiddenOperationException;
import com.ems.security.CustomUserDetails;
import com.ems.user.entity.Role;
import com.ems.user.entity.User;
import com.ems.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EmployeeServiceTest {

    @Mock
    private EmployeeRepository employeeRepository;

    @Mock
    private DepartmentRepository departmentRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private RefreshTokenService refreshTokenService;

    @Mock
    private AuditService auditService;

    private EmployeeService employeeService;
    private Department engineeringDept;

    @BeforeEach
    void setUp() {
        employeeService = new EmployeeService(
                employeeRepository,
                departmentRepository,
                userRepository,
                refreshTokenService,
                new EmployeeMapper(),
                auditService
        );

        engineeringDept = new Department();
        engineeringDept.setId(10L);
        engineeringDept.setDepartmentName("Engineering");
        engineeringDept.setDepartmentCode("ENG");
        engineeringDept.setActive(true);
    }

    @Test
    void createEmployeeNormalizesCodeAndEmail() {
        CreateEmployeeRequest request = new CreateEmployeeRequest(
                " emp-101 ",
                "Sara",
                "Khan",
                "SARA.KHAN@EMS.LOCAL",
                "+1-555-0199",
                LocalDate.of(1997, 5, 10),
                LocalDate.of(2025, 2, 1),
                "Software Engineer",
                10L,
                null,
                "123 Main St",
                null
        );

        when(employeeRepository.existsByEmployeeCodeIgnoreCase("EMP-101")).thenReturn(false);
        when(employeeRepository.existsByEmailIgnoreCase("sara.khan@ems.local")).thenReturn(false);
        when(departmentRepository.findById(10L)).thenReturn(Optional.of(engineeringDept));
        when(employeeRepository.save(any(Employee.class))).thenAnswer(inv -> {
            Employee saved = inv.getArgument(0);
            saved.setId(1L);
            return saved;
        });

        EmployeeResponse response = employeeService.createEmployee(request);

        assertThat(response.employeeId()).isEqualTo(1L);
        assertThat(response.employeeCode()).isEqualTo("EMP-101");
        assertThat(response.email()).isEqualTo("sara.khan@ems.local");
        assertThat(response.employmentStatus()).isEqualTo(EmploymentStatus.ACTIVE);
    }

    @Test
    void createEmployeeRejectsDuplicateCode() {
        CreateEmployeeRequest request = new CreateEmployeeRequest(
                "EMP-101", "Sara", "Khan", "sara@ems.local", "+15550199",
                LocalDate.of(1997, 5, 10), LocalDate.of(2025, 2, 1),
                "Engineer", 10L, null, null, null
        );
        when(employeeRepository.existsByEmployeeCodeIgnoreCase("EMP-101")).thenReturn(true);

        assertThatThrownBy(() -> employeeService.createEmployee(request))
                .isInstanceOf(DuplicateResourceException.class);
    }

    @Test
    void createEmployeeRejectsJoiningBeforeBirthDate() {
        CreateEmployeeRequest request = new CreateEmployeeRequest(
                "EMP-102", "Sara", "Khan", "sara@ems.local", "+15550199",
                LocalDate.of(2000, 5, 10), LocalDate.of(1999, 2, 1),
                "Engineer", 10L, null, null, null
        );
        when(employeeRepository.existsByEmployeeCodeIgnoreCase("EMP-102")).thenReturn(false);
        when(employeeRepository.existsByEmailIgnoreCase("sara@ems.local")).thenReturn(false);

        assertThatThrownBy(() -> employeeService.createEmployee(request))
                .isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void employeeRoleCannotViewAnotherEmployeesProfile() {
        User ownerUser = buildUser(50L, "owner@ems.local", RoleName.ROLE_EMPLOYEE);
        User otherUser = buildUser(99L, "other@ems.local", RoleName.ROLE_EMPLOYEE);

        Employee employee = new Employee();
        employee.setId(5L);
        employee.setDepartment(engineeringDept);
        employee.setUser(ownerUser);
        employee.setEmploymentStatus(EmploymentStatus.ACTIVE);

        when(employeeRepository.findWithDetailsById(5L)).thenReturn(Optional.of(employee));

        CustomUserDetails otherPrincipal = new CustomUserDetails(otherUser);
        assertThatThrownBy(() -> employeeService.getEmployeeById(5L, otherPrincipal))
                .isInstanceOf(ForbiddenOperationException.class);
    }

    @Test
    void deactivateEmployeeDisablesLinkedUserAndRevokesTokens() {
        User linkedUser = buildUser(50L, "sara@ems.local", RoleName.ROLE_EMPLOYEE);
        Employee employee = new Employee();
        employee.setId(5L);
        employee.setDepartment(engineeringDept);
        employee.setUser(linkedUser);
        employee.setEmploymentStatus(EmploymentStatus.ACTIVE);

        when(employeeRepository.findWithDetailsById(5L)).thenReturn(Optional.of(employee));
        when(employeeRepository.save(any(Employee.class))).thenAnswer(inv -> inv.getArgument(0));

        EmployeeResponse response = employeeService.deactivateEmployee(5L, 1L);

        assertThat(response.employmentStatus()).isEqualTo(EmploymentStatus.INACTIVE);
        assertThat(linkedUser.isActive()).isFalse();
        assertThat(linkedUser.getTokenVersion()).isEqualTo(1);
        verify(refreshTokenService).revokeAllForUser(50L);
    }

    @Test
    void hrCannotDeactivateEmployeeLinkedToAdminAccount() {
        User adminLinkedUser = buildUser(10L, "admin@ems.local", RoleName.ROLE_ADMIN);
        Employee employee = new Employee();
        employee.setId(6L);
        employee.setDepartment(engineeringDept);
        employee.setUser(adminLinkedUser);
        employee.setEmploymentStatus(EmploymentStatus.ACTIVE);

        when(employeeRepository.findWithDetailsById(6L)).thenReturn(Optional.of(employee));

        assertThatThrownBy(() -> employeeService.deactivateEmployee(6L, 20L, false))
                .isInstanceOf(ForbiddenOperationException.class);
        assertThat(employee.getEmploymentStatus()).isEqualTo(EmploymentStatus.ACTIVE);
        assertThat(adminLinkedUser.isActive()).isTrue();
    }

    private User buildUser(Long id, String email, RoleName roleName) {
        User user = new User();
        user.setId(id);
        user.setEmail(email);
        user.setPasswordHash("hashed");
        user.setActive(true);
        user.setRoles(Set.of(new Role(roleName)));
        return user;
    }
}

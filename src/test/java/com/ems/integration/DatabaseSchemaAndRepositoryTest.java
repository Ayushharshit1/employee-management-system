package com.ems.integration;

import com.ems.config.JpaAuditingConfig;
import com.ems.department.entity.Department;
import com.ems.department.repository.DepartmentRepository;
import com.ems.employee.entity.Employee;
import com.ems.employee.repository.EmployeeRepository;
import com.ems.enums.EmploymentStatus;
import com.ems.enums.LeaveStatus;
import com.ems.enums.LeaveType;
import com.ems.enums.RoleName;
import com.ems.leave.entity.LeaveBalance;
import com.ems.leave.entity.LeaveRequest;
import com.ems.leave.repository.LeaveBalanceRepository;
import com.ems.leave.repository.LeaveRequestRepository;
import com.ems.user.entity.Role;
import com.ems.user.entity.User;
import com.ems.user.repository.RoleRepository;
import com.ems.user.repository.UserRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.containers.MySQLContainer;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Verifies Flyway migrations, Hibernate ddl-auto=validate, unique constraints,
 * and repository queries against a real MySQL 8 container.
 */
@DataJpaTest
@ActiveProfiles(resolver = LocalMysqlAwareProfilesResolver.class)
@Import({JpaAuditingConfig.class, DatabaseSchemaAndRepositoryTest.ContainersConfig.class})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class DatabaseSchemaAndRepositoryTest {

    @TestConfiguration(proxyBeanMethods = false)
    @ConditionalOnProperty(name = "ems.test.local-mysql", havingValue = "false", matchIfMissing = true)
    static class ContainersConfig {
        @Bean
        @ServiceConnection
        MySQLContainer<?> mysqlContainer() {
            return SharedMysqlContainer.getInstance();
        }
    }

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private DepartmentRepository departmentRepository;

    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private LeaveBalanceRepository leaveBalanceRepository;

    @Autowired
    private LeaveRequestRepository leaveRequestRepository;

    @Autowired
    private EntityManager entityManager;

    @Test
    void flywaySeededExpectedRoles() {
        assertThat(roleRepository.findByName(RoleName.ROLE_ADMIN)).isPresent();
        assertThat(roleRepository.findByName(RoleName.ROLE_HR)).isPresent();
        assertThat(roleRepository.findByName(RoleName.ROLE_EMPLOYEE)).isPresent();
    }

    @Test
    void persistsDepartmentEmployeeAndUserWithAuditingTimestamps() {
        Role employeeRole = roleRepository.findByName(RoleName.ROLE_EMPLOYEE).orElseThrow();

        User user = new User();
        user.setEmail("alex.morgan@ems.local");
        user.setPasswordHash("$2a$10$dummyhashedpasswordvaluefortestingonly123456789012");
        user.setRoles(Set.of(employeeRole));
        User savedUser = userRepository.saveAndFlush(user);

        Department dept = new Department();
        dept.setDepartmentName("Engineering");
        dept.setDepartmentCode("ENG");
        Department savedDept = departmentRepository.saveAndFlush(dept);

        Employee employee = new Employee();
        employee.setUser(savedUser);
        employee.setEmployeeCode("EMP-1001");
        employee.setFirstName("Alex");
        employee.setLastName("Morgan");
        employee.setEmail("alex.morgan@ems.local");
        employee.setPhone("+15550101");
        employee.setDateOfBirth(LocalDate.of(1998, 4, 15));
        employee.setDateOfJoining(LocalDate.of(2025, 1, 10));
        employee.setDesignation("Backend Engineer");
        employee.setDepartment(savedDept);
        employee.setEmploymentStatus(EmploymentStatus.ACTIVE);

        Employee savedEmployee = employeeRepository.saveAndFlush(employee);

        assertThat(savedEmployee.getId()).isNotNull();
        assertThat(savedEmployee.getCreatedAt()).isNotNull();
        assertThat(savedEmployee.getUpdatedAt()).isNotNull();
        assertThat(employeeRepository.countByDepartmentIdAndEmploymentStatus(savedDept.getId(), EmploymentStatus.ACTIVE))
                .isEqualTo(1L);
    }

    @Test
    void enforcesUniqueDepartmentCodeConstraint() {
        Department first = new Department();
        first.setDepartmentName("Human Resources");
        first.setDepartmentCode("HR");
        departmentRepository.saveAndFlush(first);

        Department duplicate = new Department();
        duplicate.setDepartmentName("HR Duplicate");
        duplicate.setDepartmentCode("HR");

        assertThatThrownBy(() -> {
            departmentRepository.saveAndFlush(duplicate);
            entityManager.flush();
        }).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void detectsOverlappingActiveLeaveRequestsAndTracksVersion() {
        Department dept = new Department();
        dept.setDepartmentName("Operations");
        dept.setDepartmentCode("OPS");
        dept = departmentRepository.saveAndFlush(dept);

        Employee employee = new Employee();
        employee.setEmployeeCode("EMP-2001");
        employee.setFirstName("Priya");
        employee.setLastName("Nair");
        employee.setEmail("priya.nair@ems.local");
        employee.setPhone("+15550202");
        employee.setDateOfBirth(LocalDate.of(1997, 8, 20));
        employee.setDateOfJoining(LocalDate.of(2024, 6, 1));
        employee.setDesignation("Operations Analyst");
        employee.setDepartment(dept);
        employee.setEmploymentStatus(EmploymentStatus.ACTIVE);
        employee = employeeRepository.saveAndFlush(employee);

        LeaveBalance balance = new LeaveBalance();
        balance.setEmployee(employee);
        balance.setLeaveType(LeaveType.CASUAL);
        balance.setLeaveYear(2026);
        balance.setAllocatedDays(new BigDecimal("12.0"));
        balance.setUsedDays(BigDecimal.ZERO);
        balance.setRemainingDays(new BigDecimal("12.0"));
        balance = leaveBalanceRepository.saveAndFlush(balance);
        assertThat(balance.getVersion()).isZero();

        LeaveRequest request = new LeaveRequest();
        request.setEmployee(employee);
        request.setLeaveType(LeaveType.CASUAL);
        request.setStartDate(LocalDate.of(2026, 7, 10));
        request.setEndDate(LocalDate.of(2026, 7, 12));
        request.setNumberOfDays(new BigDecimal("3.0"));
        request.setReason("Family trip");
        request.setStatus(LeaveStatus.APPROVED);
        leaveRequestRepository.saveAndFlush(request);

        boolean overlaps = leaveRequestRepository.existsOverlappingLeave(
                employee.getId(),
                List.of(LeaveStatus.PENDING, LeaveStatus.APPROVED),
                LocalDate.of(2026, 7, 11),
                LocalDate.of(2026, 7, 14)
        );
        boolean doesNotOverlap = leaveRequestRepository.existsOverlappingLeave(
                employee.getId(),
                List.of(LeaveStatus.PENDING, LeaveStatus.APPROVED),
                LocalDate.of(2026, 7, 13),
                LocalDate.of(2026, 7, 15)
        );

        assertThat(overlaps).isTrue();
        assertThat(doesNotOverlap).isFalse();
    }
}

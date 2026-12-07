package com.ems.config;

import com.ems.audit.service.AuditService;
import com.ems.department.entity.Department;
import com.ems.department.repository.DepartmentRepository;
import com.ems.employee.entity.Employee;
import com.ems.employee.repository.EmployeeRepository;
import com.ems.enums.AuditAction;
import com.ems.enums.EmploymentStatus;
import com.ems.enums.LeaveStatus;
import com.ems.enums.LeaveType;
import com.ems.enums.RoleName;
import com.ems.leave.entity.LeaveBalance;
import com.ems.leave.entity.LeaveRequest;
import com.ems.leave.repository.LeaveBalanceRepository;
import com.ems.leave.repository.LeaveRequestRepository;
import com.ems.leave.service.LeavePolicyCalculator;
import com.ems.user.entity.Role;
import com.ems.user.entity.User;
import com.ems.user.repository.RoleRepository;
import com.ems.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

/**
 * Development-only sample data seeder.
 * Runs exclusively under the {@code dev} profile when {@code app.dev-seed.enabled=true}
 * and only when departments and employees tables are both empty.
 */
@Slf4j
@Component
@Profile("dev")
@Order(20)
@RequiredArgsConstructor
public class DevSeedDataRunner implements ApplicationRunner {

    private final AppProperties appProperties;
    private final DepartmentRepository departmentRepository;
    private final EmployeeRepository employeeRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final LeaveBalanceRepository leaveBalanceRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final LeavePolicyCalculator leavePolicyCalculator;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!appProperties.getDevSeed().isEnabled()) {
            return;
        }
        if (departmentRepository.count() > 0 || employeeRepository.count() > 0) {
            return;
        }

        Department eng = createDepartment("Engineering", "ENG", "[DEV] Core platform and application engineering");
        Department hr = createDepartment("Human Resources", "HR", "[DEV] People operations and talent management");
        Department prod = createDepartment("Product & Design", "PROD", "[DEV] Product strategy and UX design");
        Department fin = createDepartment("Finance & Operations", "FIN", "[DEV] Corporate finance and operations");

        String devUserPassword = appProperties.getDevSeed().getUserPassword();
        User hrUser = createDevUserIfConfigured("hr.dev@ems.local", RoleName.ROLE_HR, devUserPassword);
        User aliceUser = createDevUserIfConfigured("alice.dev@ems.local", RoleName.ROLE_EMPLOYEE, devUserPassword);
        User bobUser = createDevUserIfConfigured("bob.dev@ems.local", RoleName.ROLE_EMPLOYEE, devUserPassword);

        int currentYear = LocalDate.now().getYear();

        Employee priya = createEmployee("DEV-101", "Priya", "Nair", "hr.dev@ems.local", "+1-555-0101",
                LocalDate.of(1991, 4, 14), LocalDate.of(currentYear, 1, 15),
                "HR Manager", hr, EmploymentStatus.ACTIVE, "100 Market St, Suite 200", hrUser);

        Employee alice = createEmployee("DEV-102", "Alice", "Chen", "alice.dev@ems.local", "+1-555-0102",
                LocalDate.of(1994, 8, 22), LocalDate.of(currentYear, 2, 10),
                "Senior Backend Engineer", eng, EmploymentStatus.ACTIVE, "245 Howard St", aliceUser);

        Employee bob = createEmployee("DEV-103", "Bob", "Martinez", "bob.dev@ems.local", "+1-555-0103",
                LocalDate.of(1993, 11, 5), LocalDate.of(currentYear, 4, 3),
                "Product Designer", prod, EmploymentStatus.ON_LEAVE, "88 Brannan St", bobUser);

        Employee daniel = createEmployee("DEV-104", "Daniel", "Okafor", "daniel.dev@ems.local", "+1-555-0104",
                LocalDate.of(1990, 2, 19), LocalDate.of(currentYear, 6, 12),
                "Staff Platform Engineer", eng, EmploymentStatus.ACTIVE, "510 Townsend St", null);

        Employee maya = createEmployee("DEV-105", "Maya", "Kulkarni", "maya.dev@ems.local", "+1-555-0105",
                LocalDate.of(1995, 7, 9), LocalDate.of(currentYear, 8, 21),
                "Financial Analyst", fin, EmploymentStatus.ACTIVE, "320 Spear St", null);

        Employee liam = createEmployee("DEV-106", "Liam", "Carter", "liam.dev@ems.local", "+1-555-0106",
                LocalDate.of(1989, 12, 3), LocalDate.of(currentYear - 1, 10, 7),
                "QA Automation Lead", eng, EmploymentStatus.INACTIVE, "190 Folsom St", null);

        List<Employee> seededEmployees = List.of(priya, alice, bob, daniel, maya, liam);
        for (Employee emp : seededEmployees) {
            seedBalances(emp, currentYear);
        }

        User reviewer = hrUser != null ? hrUser : userRepository.findAll().stream().findFirst().orElse(null);

        LocalDate today = LocalDate.now();
        createLeaveRequest(alice, LeaveType.CASUAL, today.plusDays(7), today.plusDays(9),
                BigDecimal.valueOf(3.0), "[DEV] Family travel", LeaveStatus.PENDING, null, null);
        createLeaveRequest(daniel, LeaveType.EARNED, today.plusDays(14), today.plusDays(18),
                BigDecimal.valueOf(5.0), "[DEV] Annual vacation", LeaveStatus.PENDING, null, null);
        createLeaveRequest(bob, LeaveType.SICK, today.plusDays(1), today.plusDays(2),
                BigDecimal.valueOf(2.0), "[DEV] Dental recovery", LeaveStatus.APPROVED, reviewer,
                "Approved for recovery");
        createLeaveRequest(maya, LeaveType.CASUAL, today.plusDays(20), today.plusDays(21),
                BigDecimal.valueOf(2.0), "[DEV] Conference conflict", LeaveStatus.REJECTED, reviewer,
                "Quarter-end close overlap");
        createLeaveRequest(alice, LeaveType.CASUAL, today.plusDays(30), today.plusDays(30),
                BigDecimal.valueOf(1.0), "[DEV] Rescheduled appointment", LeaveStatus.CANCELLED, null, null);

        auditService.record(null, "SYSTEM_DEV_SEED", AuditAction.DEPARTMENT_CREATED, "SEED", "DEV",
                "Initialized development sample departments, employees, balances, and leave requests");
        log.info("Seeded development sample dataset: 4 departments, {} employees, 5 leave requests", seededEmployees.size());
    }

    private Department createDepartment(String name, String code, String description) {
        Department dept = new Department();
        dept.setDepartmentName(name);
        dept.setDepartmentCode(code);
        dept.setDescription(description);
        dept.setActive(true);
        return departmentRepository.save(dept);
    }

    private User createDevUserIfConfigured(String email, RoleName roleName, String rawPassword) {
        if (!StringUtils.hasText(rawPassword)) {
            return null;
        }
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            Role role = roleRepository.findByName(roleName)
                    .orElseThrow(() -> new IllegalStateException("Missing role: " + roleName));
            User user = new User();
            user.setEmail(email);
            user.setPasswordHash(passwordEncoder.encode(rawPassword));
            user.setActive(true);
            user.setRoles(Set.of(role));
            return userRepository.save(user);
        });
    }

    private Employee createEmployee(
            String code,
            String firstName,
            String lastName,
            String email,
            String phone,
            LocalDate dob,
            LocalDate doj,
            String designation,
            Department department,
            EmploymentStatus status,
            String address,
            User user
    ) {
        Employee emp = new Employee();
        emp.setEmployeeCode(code);
        emp.setFirstName(firstName);
        emp.setLastName(lastName);
        emp.setEmail(email);
        emp.setPhone(phone);
        emp.setDateOfBirth(dob);
        emp.setDateOfJoining(doj);
        emp.setDesignation(designation);
        emp.setDepartment(department);
        emp.setEmploymentStatus(status);
        emp.setAddress(address);
        emp.setUser(user);
        return employeeRepository.save(emp);
    }

    private void seedBalances(Employee employee, int year) {
        for (LeaveType type : List.of(LeaveType.CASUAL, LeaveType.SICK, LeaveType.EARNED)) {
            BigDecimal quota = leavePolicyCalculator.defaultQuota(type);
            LeaveBalance balance = new LeaveBalance();
            balance.setEmployee(employee);
            balance.setLeaveType(type);
            balance.setLeaveYear(year);
            balance.setAllocatedDays(quota);
            balance.setUsedDays(BigDecimal.ZERO);
            balance.setRemainingDays(quota);
            leaveBalanceRepository.save(balance);
        }
    }

    private void createLeaveRequest(
            Employee employee,
            LeaveType type,
            LocalDate start,
            LocalDate end,
            BigDecimal days,
            String reason,
            LeaveStatus status,
            User reviewer,
            String reviewerComment
    ) {
        LeaveRequest req = new LeaveRequest();
        req.setEmployee(employee);
        req.setLeaveType(type);
        req.setStartDate(start);
        req.setEndDate(end);
        req.setNumberOfDays(days);
        req.setReason(reason);
        req.setStatus(status);
        req.setReviewedBy(reviewer);
        req.setReviewerComment(reviewerComment);
        if (status == LeaveStatus.APPROVED || status == LeaveStatus.REJECTED) {
            req.setReviewedAt(Instant.now());
        }
        leaveRequestRepository.save(req);
    }
}

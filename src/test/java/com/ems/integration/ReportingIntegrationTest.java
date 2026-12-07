package com.ems.integration;

import com.ems.department.entity.Department;
import com.ems.employee.entity.Employee;
import com.ems.enums.EmploymentStatus;
import com.ems.enums.LeaveStatus;
import com.ems.enums.LeaveType;
import com.ems.enums.RoleName;
import com.ems.leave.entity.LeaveRequest;
import com.ems.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ReportingIntegrationTest extends AbstractIntegrationTest {

    private Employee empOne;
    private Employee empTwo;

    @BeforeEach
    void setUp() {
        resetDatabase();

        Department eng = new Department();
        eng.setDepartmentName("Engineering");
        eng.setDepartmentCode("ENG");
        eng.setActive(true);
        eng = departmentRepository.save(eng);

        Department ops = new Department();
        ops.setDepartmentName("Operations");
        ops.setDepartmentCode("OPS");
        ops.setActive(true);
        ops = departmentRepository.save(ops);

        createUser("hr@ems.local", "HrPass123!", RoleName.ROLE_HR);
        User userOne = createUser("emp1@ems.local", "EmpPass123!", RoleName.ROLE_EMPLOYEE);
        User userTwo = createUser("emp2@ems.local", "EmpPass123!", RoleName.ROLE_EMPLOYEE);

        empOne = createEmployee("EMP-901", "emp1@ems.local", eng, EmploymentStatus.ACTIVE, userOne);
        empTwo = createEmployee("EMP-902", "emp2@ems.local", eng, EmploymentStatus.INACTIVE, userTwo);
        createEmployee("EMP-903", "ops1@ems.local", ops, EmploymentStatus.ACTIVE, null);

        saveLeave(empOne, LeaveStatus.APPROVED, LocalDate.of(2027, 3, 10), LocalDate.of(2027, 3, 12), "3.0");
        saveLeave(empOne, LeaveStatus.PENDING, LocalDate.of(2027, 3, 20), LocalDate.of(2027, 3, 20), "1.0");
        saveLeave(empTwo, LeaveStatus.REJECTED, LocalDate.of(2027, 4, 2), LocalDate.of(2027, 4, 3), "2.0");
    }

    @Test
    void hrViewsAllReportsAndEmployeeAccessIsScoped() throws Exception {
        String hrToken = loginAndGetToken("hr@ems.local", "HrPass123!");
        String empOneToken = loginAndGetToken("emp1@ems.local", "EmpPass123!");

        mockMvc.perform(get("/api/v1/reports/employees/summary")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalEmployees").value(3))
                .andExpect(jsonPath("$.data.activeEmployees").value(2))
                .andExpect(jsonPath("$.data.inactiveEmployees").value(1));

        mockMvc.perform(get("/api/v1/reports/employees/by-department")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].departmentCode").value("ENG"))
                .andExpect(jsonPath("$.data[0].totalEmployees").value(2))
                .andExpect(jsonPath("$.data[0].activeEmployees").value(1))
                .andExpect(jsonPath("$.data[1].departmentCode").value("OPS"))
                .andExpect(jsonPath("$.data[1].totalEmployees").value(1));

        mockMvc.perform(get("/api/v1/reports/leaves/summary")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalRequests").value(3))
                .andExpect(jsonPath("$.data.approvedRequests").value(1))
                .andExpect(jsonPath("$.data.pendingRequests").value(1))
                .andExpect(jsonPath("$.data.rejectedRequests").value(1));

        mockMvc.perform(get("/api/v1/reports/leaves/monthly")
                        .header("Authorization", "Bearer " + hrToken)
                        .param("year", "2027"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.year").value(2027))
                .andExpect(jsonPath("$.data.months[0].month").value(3))
                .andExpect(jsonPath("$.data.months[0].approvedDays").value(3.0));

        mockMvc.perform(get("/api/v1/reports/employees/summary")
                        .header("Authorization", "Bearer " + empOneToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/reports/employees/" + empOne.getId() + "/leaves")
                        .header("Authorization", "Bearer " + empOneToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2));

        mockMvc.perform(get("/api/v1/reports/employees/" + empTwo.getId() + "/leaves")
                        .header("Authorization", "Bearer " + empOneToken))
                .andExpect(status().isForbidden());
    }

    private void saveLeave(Employee emp, LeaveStatus status, LocalDate start, LocalDate end, String days) {
        LeaveRequest req = new LeaveRequest();
        req.setEmployee(emp);
        req.setLeaveType(LeaveType.CASUAL);
        req.setStartDate(start);
        req.setEndDate(end);
        req.setNumberOfDays(new BigDecimal(days));
        req.setReason("Scheduled");
        req.setStatus(status);
        leaveRequestRepository.save(req);
    }

    private Employee createEmployee(String code, String email, Department dept, EmploymentStatus status, User user) {
        Employee emp = new Employee();
        emp.setEmployeeCode(code);
        emp.setFirstName("Test");
        emp.setLastName("Emp");
        emp.setEmail(email);
        emp.setPhone("+15550900");
        emp.setDateOfBirth(LocalDate.of(1996, 1, 1));
        emp.setDateOfJoining(LocalDate.of(2024, 1, 1));
        emp.setDesignation("Engineer");
        emp.setDepartment(dept);
        emp.setEmploymentStatus(status);
        emp.setUser(user);
        return employeeRepository.save(emp);
    }
}

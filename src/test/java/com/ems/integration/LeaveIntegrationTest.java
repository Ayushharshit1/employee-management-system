package com.ems.integration;

import com.ems.department.entity.Department;
import com.ems.employee.entity.Employee;
import com.ems.enums.EmploymentStatus;
import com.ems.enums.LeaveType;
import com.ems.enums.RoleName;
import com.ems.leave.dto.ApplyLeaveRequest;
import com.ems.leave.dto.LeaveReviewRequest;
import com.ems.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.time.LocalDate;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class LeaveIntegrationTest extends AbstractIntegrationTest {

    private User hrUser;
    private User empOneUser;
    private User empTwoUser;

    @BeforeEach
    void setUp() {
        resetDatabase();

        Department dept = new Department();
        dept.setDepartmentName("Engineering");
        dept.setDepartmentCode("ENG");
        dept.setActive(true);
        dept = departmentRepository.save(dept);

        hrUser = createUser("hr@ems.local", "HrPass123!", RoleName.ROLE_HR);
        empOneUser = createUser("emp1@ems.local", "EmpPass123!", RoleName.ROLE_EMPLOYEE);
        empTwoUser = createUser("emp2@ems.local", "EmpPass123!", RoleName.ROLE_EMPLOYEE);

        createEmployee("EMP-701", "emp1@ems.local", dept, empOneUser);
        createEmployee("EMP-702", "emp2@ems.local", dept, empTwoUser);
        createEmployee("EMP-700", "hr@ems.local", dept, hrUser);
    }

    @Test
    void fullLeaveApplicationApprovalBalanceAndCancellationWorkflow() throws Exception {
        String empOneToken = loginAndGetToken("emp1@ems.local", "EmpPass123!");
        String empTwoToken = loginAndGetToken("emp2@ems.local", "EmpPass123!");
        String hrToken = loginAndGetToken("hr@ems.local", "HrPass123!");

        LocalDate start = LocalDate.now().plusDays(10);
        LocalDate end = start.plusDays(2);

        String createdJson = mockMvc.perform(post("/api/v1/leaves")
                        .header("Authorization", "Bearer " + empOneToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new ApplyLeaveRequest(LeaveType.CASUAL, start, end, "Family visit"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.numberOfDays").value(3.0))
                .andReturn().getResponse().getContentAsString();

        long leaveId = objectMapper.readTree(createdJson).get("data").get("leaveRequestId").asLong();

        mockMvc.perform(post("/api/v1/leaves")
                        .header("Authorization", "Bearer " + empOneToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new ApplyLeaveRequest(LeaveType.CASUAL, start.plusDays(1), end.plusDays(1), "Overlap"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("BUSINESS_RULE_VIOLATION"));

        mockMvc.perform(patch("/api/v1/leaves/" + leaveId + "/approve")
                        .header("Authorization", "Bearer " + empOneToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/leaves/" + leaveId)
                        .header("Authorization", "Bearer " + empTwoToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/leaves/" + leaveId + "/cancel")
                        .header("Authorization", "Bearer " + empTwoToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/leaves/pending")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));

        mockMvc.perform(patch("/api/v1/leaves/" + leaveId + "/approve")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LeaveReviewRequest("Approved"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("APPROVED"));

        mockMvc.perform(patch("/api/v1/leaves/" + leaveId + "/approve")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/leaves/my/balances")
                        .header("Authorization", "Bearer " + empOneToken)
                        .param("year", String.valueOf(start.getYear())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].leaveType").value("CASUAL"))
                .andExpect(jsonPath("$.data[0].usedDays").value(3.0))
                .andExpect(jsonPath("$.data[0].remainingDays").value(9.0));

        String hrOwnLeaveJson = mockMvc.perform(post("/api/v1/leaves")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new ApplyLeaveRequest(LeaveType.SICK, start.plusDays(10), start.plusDays(10), "Checkup"))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long hrLeaveId = objectMapper.readTree(hrOwnLeaveJson).get("data").get("leaveRequestId").asLong();

        mockMvc.perform(patch("/api/v1/leaves/" + hrLeaveId + "/approve")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/leaves/" + hrLeaveId + "/cancel")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));
    }

    @Test
    void invalidDatesAndInsufficientBalanceAreRejected() throws Exception {
        String empOneToken = loginAndGetToken("emp1@ems.local", "EmpPass123!");
        LocalDate futureStart = LocalDate.now().plusDays(15);

        // End date before start date
        mockMvc.perform(post("/api/v1/leaves")
                        .header("Authorization", "Bearer " + empOneToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new ApplyLeaveRequest(LeaveType.CASUAL, futureStart, futureStart.minusDays(2), "Invalid"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("BUSINESS_RULE_VIOLATION"));

        // Past date rejected
        mockMvc.perform(post("/api/v1/leaves")
                        .header("Authorization", "Bearer " + empOneToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new ApplyLeaveRequest(LeaveType.CASUAL, LocalDate.now().minusDays(3), LocalDate.now().minusDays(2), "Past"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("BUSINESS_RULE_VIOLATION"));

        // Exceeds default CASUAL quota (12 days)
        mockMvc.perform(post("/api/v1/leaves")
                        .header("Authorization", "Bearer " + empOneToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new ApplyLeaveRequest(LeaveType.CASUAL, futureStart, futureStart.plusDays(20), "Too long"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("BUSINESS_RULE_VIOLATION"));
    }

    @Test
    void hrRejectsLeaveAndFiltersByStatus() throws Exception {
        String empOneToken = loginAndGetToken("emp1@ems.local", "EmpPass123!");
        String hrToken = loginAndGetToken("hr@ems.local", "HrPass123!");

        LocalDate start = LocalDate.now().plusDays(20);
        String createdJson = mockMvc.perform(post("/api/v1/leaves")
                        .header("Authorization", "Bearer " + empOneToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new ApplyLeaveRequest(LeaveType.EARNED, start, start.plusDays(1), "Trip"))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long leaveId = objectMapper.readTree(createdJson).get("data").get("leaveRequestId").asLong();

        mockMvc.perform(patch("/api/v1/leaves/" + leaveId + "/reject")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LeaveReviewRequest("Peak sprint week"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REJECTED"))
                .andExpect(jsonPath("$.data.reviewerComment").value("Peak sprint week"));

        mockMvc.perform(get("/api/v1/leaves")
                        .header("Authorization", "Bearer " + hrToken)
                        .param("status", "REJECTED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].leaveRequestId").value(leaveId));
    }

    private void createEmployee(String code, String email, Department dept, User user) {
        Employee emp = new Employee();
        emp.setEmployeeCode(code);
        emp.setFirstName("Test");
        emp.setLastName("User");
        emp.setEmail(email);
        emp.setPhone("+15550100");
        emp.setDateOfBirth(LocalDate.of(1996, 1, 1));
        emp.setDateOfJoining(LocalDate.of(2024, 1, 1));
        emp.setDesignation("Engineer");
        emp.setDepartment(dept);
        emp.setEmploymentStatus(EmploymentStatus.ACTIVE);
        emp.setUser(user);
        employeeRepository.save(emp);
    }
}

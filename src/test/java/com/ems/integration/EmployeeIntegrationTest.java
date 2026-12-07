package com.ems.integration;

import com.ems.auth.dto.LoginRequest;
import com.ems.department.entity.Department;
import com.ems.employee.dto.CreateEmployeeRequest;
import com.ems.employee.dto.UpdateEmployeeRequest;
import com.ems.employee.dto.UpdateOwnProfileRequest;
import com.ems.enums.EmploymentStatus;
import com.ems.enums.RoleName;
import com.ems.user.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class EmployeeIntegrationTest extends AbstractIntegrationTest {

    private Department engineeringDept;
    private User empUserOne;
    private User empUserTwo;

    @BeforeEach
    void setUp() {
        resetDatabase();

        engineeringDept = new Department();
        engineeringDept.setDepartmentName("Engineering");
        engineeringDept.setDepartmentCode("ENG");
        engineeringDept.setActive(true);
        engineeringDept = departmentRepository.save(engineeringDept);

        createUser("hr@ems.local", "HrPass123!", RoleName.ROLE_HR);
        empUserOne = createUser("emp1@ems.local", "EmpPass123!", RoleName.ROLE_EMPLOYEE);
        empUserTwo = createUser("emp2@ems.local", "EmpPass123!", RoleName.ROLE_EMPLOYEE);
    }

    @Test
    void hrCreatesSearchesUpdatesAndDeactivatesEmployees() throws Exception {
        String hrToken = loginAndGetToken("hr@ems.local", "HrPass123!");

        CreateEmployeeRequest empOneReq = new CreateEmployeeRequest(
                "EMP-001", "Aarav", "Patel", "aarav@ems.local", "+15550101",
                LocalDate.of(1996, 3, 12), LocalDate.of(2024, 1, 15),
                "Backend Developer", engineeringDept.getId(), EmploymentStatus.ACTIVE,
                "Austin, TX", empUserOne.getId()
        );

        MvcResult createdResult = mockMvc.perform(post("/api/v1/employees")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(empOneReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.employeeCode").value("EMP-001"))
                .andExpect(jsonPath("$.data.department.departmentCode").value("ENG"))
                .andReturn();

        long empOneId = objectMapper.readTree(createdResult.getResponse().getContentAsString())
                .get("data").get("employeeId").asLong();

        mockMvc.perform(post("/api/v1/employees")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(empOneReq)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("DUPLICATE_RESOURCE"));

        mockMvc.perform(get("/api/v1/employees")
                        .header("Authorization", "Bearer " + hrToken)
                        .param("search", "aarav")
                        .param("departmentId", String.valueOf(engineeringDept.getId()))
                        .param("status", "ACTIVE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].email").value("aarav@ems.local"));

        UpdateEmployeeRequest updateReq = new UpdateEmployeeRequest(
                "EMP-001", "Aarav", "Patel", "aarav@ems.local", "+15550101",
                LocalDate.of(1996, 3, 12), LocalDate.of(2024, 1, 15),
                "Senior Backend Developer", engineeringDept.getId(), EmploymentStatus.ACTIVE,
                "Austin, TX", empUserOne.getId()
        );

        mockMvc.perform(put("/api/v1/employees/" + empOneId)
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.designation").value("Senior Backend Developer"));

        mockMvc.perform(patch("/api/v1/employees/" + empOneId + "/deactivate")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.employmentStatus").value("INACTIVE"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("emp1@ems.local", "EmpPass123!"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void employeeAccessControlAndSelfProfileUpdate() throws Exception {
        String hrToken = loginAndGetToken("hr@ems.local", "HrPass123!");

        long empOneId = createEmployeeViaApi(hrToken, "EMP-101", "emp1@ems.local", empUserOne.getId());
        long empTwoId = createEmployeeViaApi(hrToken, "EMP-102", "emp2@ems.local", empUserTwo.getId());

        String empOneToken = loginAndGetToken("emp1@ems.local", "EmpPass123!");

        mockMvc.perform(get("/api/v1/employees/me")
                        .header("Authorization", "Bearer " + empOneToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.employeeId").value(empOneId));

        mockMvc.perform(get("/api/v1/employees/" + empOneId)
                        .header("Authorization", "Bearer " + empOneToken))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/v1/employees/me")
                        .header("Authorization", "Bearer " + empOneToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateOwnProfileRequest("+19998887777", "New Address"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.phone").value("+19998887777"))
                .andExpect(jsonPath("$.data.address").value("New Address"));

        mockMvc.perform(get("/api/v1/employees")
                        .header("Authorization", "Bearer " + empOneToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/employees/" + empTwoId)
                        .header("Authorization", "Bearer " + empOneToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void invalidEmployeePayloadReturnsValidationFieldErrors() throws Exception {
        String hrToken = loginAndGetToken("hr@ems.local", "HrPass123!");

        CreateEmployeeRequest invalidReq = new CreateEmployeeRequest(
                "", "Aarav", "Patel", "not-an-email", "bad",
                LocalDate.of(2000, 1, 1), LocalDate.of(1999, 1, 1),
                "", engineeringDept.getId(), EmploymentStatus.ACTIVE, null, null
        );

        mockMvc.perform(post("/api/v1/employees")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidReq)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.employeeCode").exists())
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.fieldErrors.phone").exists());
    }

    @Test
    void validationFailsWhenRequiredFieldsMissing() throws Exception {
        String hrToken = loginAndGetToken("hr@ems.local", "HrPass123!");

        mockMvc.perform(post("/api/v1/employees")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.employeeCode").exists())
                .andExpect(jsonPath("$.fieldErrors.email").exists());
    }

    private long createEmployeeViaApi(String hrToken, String code, String email, Long userId) throws Exception {
        CreateEmployeeRequest req = new CreateEmployeeRequest(
                code, "First", "Last", email, "+15550000",
                LocalDate.of(1995, 1, 1), LocalDate.of(2024, 1, 1),
                "Analyst", engineeringDept.getId(), EmploymentStatus.ACTIVE,
                "Office", userId
        );
        MvcResult result = mockMvc.perform(post("/api/v1/employees")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .get("data").get("employeeId").asLong();
    }
}

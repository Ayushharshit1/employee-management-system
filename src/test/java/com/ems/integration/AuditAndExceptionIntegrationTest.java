package com.ems.integration;

import com.ems.department.entity.Department;
import com.ems.employee.dto.CreateEmployeeRequest;
import com.ems.enums.EmploymentStatus;
import com.ems.enums.RoleName;
import com.ems.user.dto.CreateUserRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.time.LocalDate;
import java.util.Set;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AuditAndExceptionIntegrationTest extends AbstractIntegrationTest {

    private Department dept;

    @BeforeEach
    void setUp() {
        resetDatabase();

        dept = new Department();
        dept.setDepartmentName("Engineering");
        dept.setDepartmentCode("ENG");
        dept.setActive(true);
        dept = departmentRepository.save(dept);

        createUser("admin@ems.local", "AdminPass123!", RoleName.ROLE_ADMIN);
        createUser("hr@ems.local", "HrPass123!", RoleName.ROLE_HR);
    }

    @Test
    void recordsAuditLogsWithoutSecretsAndRestrictsAccessToAdmin() throws Exception {
        String adminToken = loginAndGetToken("admin@ems.local", "AdminPass123!");
        String hrToken = loginAndGetToken("hr@ems.local", "HrPass123!");

        mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateUserRequest(
                                "newemp@ems.local", "SuperSecretPass99!", Set.of(RoleName.ROLE_EMPLOYEE), true))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/employees")
                        .header("Authorization", "Bearer " + hrToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateEmployeeRequest(
                                "EMP-801", "Nina", "Ray", "nina@ems.local", "+15550801",
                                LocalDate.of(1998, 6, 1), LocalDate.of(2025, 3, 1),
                                "QA Engineer", dept.getId(), EmploymentStatus.ACTIVE, "Boston", null))))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/audit-logs")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/audit-logs")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("action", "EMPLOYEE_CREATED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].actorEmail").value("hr@ems.local"));

        mockMvc.perform(get("/api/v1/audit-logs")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("SuperSecretPass99!"))));
    }

    @Test
    void returnsCleanErrorJsonForInvalidPathParamAndUnsupportedHttpMethod() throws Exception {
        String adminToken = loginAndGetToken("admin@ems.local", "AdminPass123!");

        mockMvc.perform(get("/api/v1/employees/not-a-number")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_PARAMETER"));

        mockMvc.perform(delete("/api/v1/auth/login")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.errorCode").value("METHOD_NOT_ALLOWED"));
    }
}

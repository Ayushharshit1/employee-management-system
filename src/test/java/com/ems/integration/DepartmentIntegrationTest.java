package com.ems.integration;

import com.ems.department.dto.CreateDepartmentRequest;
import com.ems.department.dto.UpdateDepartmentRequest;
import com.ems.department.entity.Department;
import com.ems.employee.entity.Employee;
import com.ems.enums.EmploymentStatus;
import com.ems.enums.RoleName;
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

class DepartmentIntegrationTest extends AbstractIntegrationTest {

    @BeforeEach
    void setUp() {
        resetDatabase();
        createUser("admin@ems.local", "AdminPass123!", RoleName.ROLE_ADMIN);
        createUser("hr@ems.local", "HrPass123!", RoleName.ROLE_HR);
        createUser("emp@ems.local", "EmpPass123!", RoleName.ROLE_EMPLOYEE);
    }

    @Test
    void departmentWorkflowAndActiveEmployeeGuard() throws Exception {
        String adminToken = loginAndGetToken("admin@ems.local", "AdminPass123!");
        String hrToken = loginAndGetToken("hr@ems.local", "HrPass123!");
        String empToken = loginAndGetToken("emp@ems.local", "EmpPass123!");

        long engId = createDepartmentViaApi(adminToken, "Engineering", "ENG");
        long opsId = createDepartmentViaApi(adminToken, "Operations", "OPS");

        mockMvc.perform(post("/api/v1/departments")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateDepartmentRequest("Eng 2", "eng", null))))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/v1/departments")
                        .header("Authorization", "Bearer " + empToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(2));

        mockMvc.perform(post("/api/v1/departments")
                        .header("Authorization", "Bearer " + empToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateDepartmentRequest("Sales", "SLS", null))))
                .andExpect(status().isForbidden());

        Department eng = departmentRepository.findById(engId).orElseThrow();
        Employee employee = new Employee();
        employee.setEmployeeCode("EMP-501");
        employee.setFirstName("Maya");
        employee.setLastName("Lin");
        employee.setEmail("maya@ems.local");
        employee.setPhone("+15550501");
        employee.setDateOfBirth(LocalDate.of(1996, 2, 14));
        employee.setDateOfJoining(LocalDate.of(2024, 5, 1));
        employee.setDesignation("Engineer");
        employee.setDepartment(eng);
        employee.setEmploymentStatus(EmploymentStatus.ACTIVE);
        employee = employeeRepository.save(employee);

        mockMvc.perform(patch("/api/v1/departments/" + engId + "/deactivate")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("BUSINESS_RULE_VIOLATION"));

        mockMvc.perform(patch("/api/v1/departments/" + opsId + "/employees/" + employee.getId())
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.department.departmentCode").value("OPS"));

        mockMvc.perform(get("/api/v1/departments/" + opsId + "/employees")
                        .header("Authorization", "Bearer " + hrToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));

        mockMvc.perform(patch("/api/v1/departments/" + engId + "/deactivate")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.active").value(false));

        mockMvc.perform(put("/api/v1/departments/" + opsId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateDepartmentRequest("Operations", "OPS", "Business operations", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.description").value("Business operations"));
    }

    @Test
    void invalidDepartmentPayloadReturns400ValidationError() throws Exception {
        String adminToken = loginAndGetToken("admin@ems.local", "AdminPass123!");

        mockMvc.perform(post("/api/v1/departments")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateDepartmentRequest("", "", null))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fieldErrors.departmentName").exists())
                .andExpect(jsonPath("$.fieldErrors.departmentCode").exists());
    }

    private long createDepartmentViaApi(String token, String name, String code) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/departments")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateDepartmentRequest(name, code, null))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString())
                .get("data").get("departmentId").asLong();
    }
}

package com.ems.integration;

import com.ems.accessrequest.repository.AccessRequestRepository;
import com.ems.accessrequest.repository.UserInvitationRepository;
import com.ems.audit.repository.AuditLogRepository;
import com.ems.auth.dto.LoginRequest;
import com.ems.auth.repository.RefreshTokenRepository;
import com.ems.department.repository.DepartmentRepository;
import com.ems.employee.repository.EmployeeRepository;
import com.ems.enums.RoleName;
import com.ems.leave.repository.LeaveBalanceRepository;
import com.ems.leave.repository.LeaveRequestRepository;
import com.ems.user.entity.Role;
import com.ems.user.entity.User;
import com.ems.user.repository.RoleRepository;
import com.ems.user.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.MySQLContainer;

import java.util.Set;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles(resolver = LocalMysqlAwareProfilesResolver.class)
@Import(AbstractIntegrationTest.ContainersConfig.class)
public abstract class AbstractIntegrationTest {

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
    protected MockMvc mockMvc;

    @Autowired
    protected ObjectMapper objectMapper;

    @Autowired
    protected AccessRequestRepository accessRequestRepository;

    @Autowired
    protected UserInvitationRepository userInvitationRepository;

    @Autowired
    protected AuditLogRepository auditLogRepository;

    @Autowired
    protected LeaveRequestRepository leaveRequestRepository;

    @Autowired
    protected LeaveBalanceRepository leaveBalanceRepository;

    @Autowired
    protected EmployeeRepository employeeRepository;

    @Autowired
    protected DepartmentRepository departmentRepository;

    @Autowired
    protected RefreshTokenRepository refreshTokenRepository;

    @Autowired
    protected UserRepository userRepository;

    @Autowired
    protected RoleRepository roleRepository;

    @Autowired
    protected PasswordEncoder passwordEncoder;

    @AfterEach
    void cleanUpTestData() {
        resetDatabase();
    }

    protected void resetDatabase() {
        auditLogRepository.deleteAll();
        userInvitationRepository.deleteAll();
        accessRequestRepository.deleteAll();
        leaveRequestRepository.deleteAll();
        leaveBalanceRepository.deleteAll();
        employeeRepository.deleteAll();
        departmentRepository.deleteAll();
        refreshTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    protected User createUser(String email, String rawPassword, RoleName roleName) {
        Role role = roleRepository.findByName(roleName).orElseThrow();
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setActive(true);
        user.setRoles(Set.of(role));
        return userRepository.save(user);
    }

    protected String loginAndGetToken(String email, String password) throws Exception {
        String res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, password))))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(res).get("data").get("accessToken").asText();
    }
}

package com.ems.unit;

import com.ems.audit.service.AuditService;
import com.ems.auth.service.RefreshTokenService;
import com.ems.enums.RoleName;
import com.ems.exception.BusinessRuleException;
import com.ems.exception.DuplicateResourceException;
import com.ems.user.dto.CreateUserRequest;
import com.ems.user.dto.UpdateUserRequest;
import com.ems.user.dto.UserResponse;
import com.ems.user.entity.Role;
import com.ems.user.entity.User;
import com.ems.user.mapper.UserMapper;
import com.ems.user.repository.RoleRepository;
import com.ems.user.repository.UserRepository;
import com.ems.user.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private RefreshTokenService refreshTokenService;

    @Mock
    private AuditService auditService;

    private UserService userService;

    @BeforeEach
    void setUp() {
        userService = new UserService(
                userRepository,
                roleRepository,
                passwordEncoder,
                refreshTokenService,
                new UserMapper(),
                auditService
        );
    }

    @Test
    void createUserHashesPasswordAndNormalizesEmail() {
        Role hrRole = new Role(RoleName.ROLE_HR);
        when(userRepository.existsByEmailIgnoreCase("hr@ems.local")).thenReturn(false);
        when(roleRepository.findByName(RoleName.ROLE_HR)).thenReturn(Optional.of(hrRole));
        when(passwordEncoder.encode("SecretPass123!")).thenReturn("encoded-hash");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(10L);
            return u;
        });

        UserResponse response = userService.createUser(new CreateUserRequest(
                "  HR@ems.local ", "SecretPass123!", Set.of(RoleName.ROLE_HR), true
        ));

        assertThat(response.id()).isEqualTo(10L);
        assertThat(response.email()).isEqualTo("hr@ems.local");
        assertThat(response.roles()).containsExactly("ROLE_HR");
        verify(passwordEncoder).encode("SecretPass123!");
    }

    @Test
    void createUserRejectsDuplicateEmail() {
        when(userRepository.existsByEmailIgnoreCase("dup@ems.local")).thenReturn(true);

        assertThatThrownBy(() -> userService.createUser(new CreateUserRequest(
                "dup@ems.local", "SecretPass123!", Set.of(RoleName.ROLE_EMPLOYEE), true
        ))).isInstanceOf(DuplicateResourceException.class);
    }

    @Test
    void adminCannotDeactivateOwnAccount() {
        User admin = new User();
        admin.setId(1L);
        admin.setEmail("admin@ems.local");
        admin.setActive(true);
        admin.setRoles(Set.of(new Role(RoleName.ROLE_ADMIN)));

        when(userRepository.findWithRolesById(1L)).thenReturn(Optional.of(admin));

        assertThatThrownBy(() -> userService.updateUserStatus(1L, false, 1L))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("own account");
    }

    @Test
    void deactivatingAnotherUserBumpsTokenVersionAndRevokesTokens() {
        User target = new User();
        target.setId(2L);
        target.setEmail("user@ems.local");
        target.setActive(true);
        target.setTokenVersion(0);
        target.setRoles(Set.of(new Role(RoleName.ROLE_EMPLOYEE)));

        when(userRepository.findWithRolesById(2L)).thenReturn(Optional.of(target));
        when(roleRepository.findByName(RoleName.ROLE_HR)).thenReturn(Optional.of(new Role(RoleName.ROLE_HR)));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponse updated = userService.updateUser(
                2L, new UpdateUserRequest(Set.of(RoleName.ROLE_HR), false), 1L
        );

        assertThat(updated.active()).isFalse();
        assertThat(target.getTokenVersion()).isEqualTo(1);
        verify(refreshTokenService).revokeAllForUser(2L);
    }
}

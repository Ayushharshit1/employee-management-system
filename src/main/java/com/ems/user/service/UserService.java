package com.ems.user.service;

import com.ems.audit.service.AuditService;
import com.ems.auth.service.RefreshTokenService;
import com.ems.common.PageResponse;
import com.ems.enums.AuditAction;
import com.ems.enums.RoleName;
import com.ems.exception.BusinessRuleException;
import com.ems.exception.DuplicateResourceException;
import com.ems.exception.ResourceNotFoundException;
import com.ems.user.dto.CreateUserRequest;
import com.ems.user.dto.UpdateUserRequest;
import com.ems.user.dto.UserResponse;
import com.ems.user.entity.Role;
import com.ems.user.entity.User;
import com.ems.user.mapper.UserMapper;
import com.ems.user.repository.RoleRepository;
import com.ems.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.Set;

/**
 * Manages user accounts, role assignments, and account activation state.
 */
@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final RefreshTokenService refreshTokenService;
    private final UserMapper userMapper;
    private final AuditService auditService;

    @Transactional
    public UserResponse createUser(CreateUserRequest request) {
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new DuplicateResourceException("A user with this email already exists");
        }

        User newUser = new User();
        newUser.setEmail(email);
        newUser.setPasswordHash(passwordEncoder.encode(request.password()));
        newUser.setRoles(loadRoles(request.roles()));
        newUser.setActive(request.active() == null || request.active());

        User saved = userRepository.save(newUser);
        auditService.recordCurrentActor(
                AuditAction.USER_CREATED,
                "USER",
                saved.getId(),
                "Created user " + saved.getEmail() + " with roles " + request.roles()
        );
        return userMapper.toResponse(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<UserResponse> getUsers(Pageable pageable) {
        return PageResponse.from(userRepository.findAll(pageable), userMapper::toResponse);
    }

    @Transactional(readOnly = true)
    public UserResponse getUserById(Long id) {
        User user = userRepository.findWithRolesById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
        return userMapper.toResponse(user);
    }

    @Transactional
    public UserResponse updateUser(Long id, UpdateUserRequest request, Long actorUserId) {
        User user = userRepository.findWithRolesById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));

        preventSelfDeactivation(id, actorUserId, request.active());

        user.setRoles(loadRoles(request.roles()));
        user.setActive(request.active());
        user.setTokenVersion(user.getTokenVersion() + 1);

        if (!user.isActive()) {
            refreshTokenService.revokeAllForUser(id);
        }

        User saved = userRepository.save(user);
        auditService.recordCurrentActor(
                AuditAction.USER_UPDATED,
                "USER",
                saved.getId(),
                "Updated roles=" + request.roles() + ", active=" + saved.isActive()
        );
        return userMapper.toResponse(saved);
    }

    @Transactional
    public UserResponse updateUserStatus(Long id, boolean active, Long actorUserId) {
        User user = userRepository.findWithRolesById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));

        preventSelfDeactivation(id, actorUserId, active);

        user.setActive(active);
        if (!active) {
            user.setTokenVersion(user.getTokenVersion() + 1);
            refreshTokenService.revokeAllForUser(id);
        }

        User saved = userRepository.save(user);
        auditService.recordCurrentActor(
                active ? AuditAction.USER_ACTIVATED : AuditAction.USER_DEACTIVATED,
                "USER",
                saved.getId(),
                "Changed active status to " + saved.isActive()
        );
        return userMapper.toResponse(saved);
    }

    private void preventSelfDeactivation(Long targetId, Long actorUserId, boolean active) {
        if (targetId.equals(actorUserId) && !active) {
            throw new BusinessRuleException("Administrators cannot deactivate their own account");
        }
    }

    private Set<Role> loadRoles(Set<RoleName> roleNames) {
        Set<Role> resolved = new HashSet<>();
        for (RoleName roleName : roleNames) {
            Role role = roleRepository.findByName(roleName)
                    .orElseThrow(() -> new ResourceNotFoundException("Role not found: " + roleName));
            resolved.add(role);
        }
        return resolved;
    }
}

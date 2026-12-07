package com.ems.config;

import com.ems.enums.RoleName;
import com.ems.user.entity.Role;
import com.ems.user.entity.User;
import com.ems.user.repository.RoleRepository;
import com.ems.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.Set;

/**
 * Seeds a single initial ADMIN account on an empty database when BOOTSTRAP_ADMIN_* env vars are set.
 */
@Slf4j
@Component
@Order(10)
@RequiredArgsConstructor
public class BootstrapAdminRunner implements ApplicationRunner {

    private final AppProperties appProperties;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        String email = appProperties.getBootstrapAdmin().getEmail();
        String password = appProperties.getBootstrapAdmin().getPassword();

        if (!StringUtils.hasText(email) || !StringUtils.hasText(password)) {
            return;
        }

        if (userRepository.count() > 0) {
            return;
        }

        Role adminRole = roleRepository.findByName(RoleName.ROLE_ADMIN)
                .orElseThrow(() -> new IllegalStateException("ROLE_ADMIN must exist before bootstrapping admin user"));

        User admin = new User();
        admin.setEmail(email.trim().toLowerCase());
        admin.setPasswordHash(passwordEncoder.encode(password));
        admin.setActive(true);
        admin.setRoles(Set.of(adminRole));

        userRepository.save(admin);
        log.info("Bootstrapped initial ADMIN account for {}", admin.getEmail());
    }
}

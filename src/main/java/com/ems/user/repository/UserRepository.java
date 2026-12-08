package com.ems.user.repository;

import com.ems.enums.RoleName;
import com.ems.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.lang.Nullable;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {

    Optional<User> findByEmailIgnoreCase(String email);

    @EntityGraph(attributePaths = "roles")
    Optional<User> findWithRolesById(Long id);

    @Override
    @EntityGraph(attributePaths = "roles")
    Page<User> findAll(@Nullable Specification<User> spec, Pageable pageable);

    List<User> findByRoles_Name(RoleName roleName);

    boolean existsByEmailIgnoreCase(String email);

    long countByActiveTrue();

    long countByActiveFalse();
}

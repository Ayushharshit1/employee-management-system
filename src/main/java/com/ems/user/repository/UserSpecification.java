package com.ems.user.repository;

import com.ems.enums.RoleName;
import com.ems.user.entity.Role;
import com.ems.user.entity.User;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Dynamic JPA criteria specifications for administrative user filtering and monitoring.
 */
public final class UserSpecification {

    private UserSpecification() {
    }

    public static Specification<User> withFilters(
            String email,
            RoleName role,
            Boolean active,
            Instant lastLoginFrom,
            Instant lastLoginTo
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (query != null) {
                query.distinct(true);
            }

            if (StringUtils.hasText(email)) {
                String pattern = "%" + email.trim().toLowerCase() + "%";
                predicates.add(cb.like(cb.lower(root.get("email")), pattern));
            }
            if (role != null) {
                Join<User, Role> roleJoin = root.join("roles", JoinType.INNER);
                predicates.add(cb.equal(roleJoin.get("name"), role));
            }
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            if (lastLoginFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("lastLoginAt"), lastLoginFrom));
            }
            if (lastLoginTo != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("lastLoginAt"), lastLoginTo));
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }
}

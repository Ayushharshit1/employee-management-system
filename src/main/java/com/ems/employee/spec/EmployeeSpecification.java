package com.ems.employee.spec;

import com.ems.employee.entity.Employee;
import com.ems.enums.EmploymentStatus;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;

/**
 * Dynamic JPA Criteria builder for employee search and multi-criteria filtering.
 */
public final class EmployeeSpecification {

    private EmployeeSpecification() {
    }

    public static Specification<Employee> withFilters(
            String search,
            Long departmentId,
            String designation,
            EmploymentStatus status
    ) {
        return (root, query, cb) -> {
            // Avoid fetching associations during Spring Data's count query
            if (query != null && query.getResultType() != Long.class && query.getResultType() != long.class) {
                root.fetch("department", JoinType.LEFT);
                root.fetch("user", JoinType.LEFT);
            }

            List<Predicate> predicates = new ArrayList<>();

            if (StringUtils.hasText(search)) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("firstName")), pattern),
                        cb.like(cb.lower(root.get("lastName")), pattern),
                        cb.like(cb.lower(root.get("email")), pattern),
                        cb.like(cb.lower(root.get("employeeCode")), pattern)
                ));
            }

            if (departmentId != null) {
                predicates.add(cb.equal(root.get("department").get("id"), departmentId));
            }

            if (StringUtils.hasText(designation)) {
                predicates.add(cb.equal(
                        cb.lower(root.get("designation")),
                        designation.trim().toLowerCase()
                ));
            }

            if (status != null) {
                predicates.add(cb.equal(root.get("employmentStatus"), status));
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }
}

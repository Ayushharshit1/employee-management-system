package com.ems.audit.repository;

import com.ems.audit.entity.AuditLog;
import com.ems.enums.AuditAction;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

/**
 * Dynamic JPA criteria specifications for querying audit trails safely.
 */
public final class AuditLogSpecification {

    private AuditLogSpecification() {
    }

    public static Specification<AuditLog> withFilters(
            AuditAction action,
            Collection<AuditAction> actions,
            String actorEmail,
            Collection<String> actorEmailsIn,
            Long relatedUserId,
            String relatedUserEmail,
            Instant from,
            Instant to
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (action != null) {
                predicates.add(cb.equal(root.get("action"), action));
            }
            if (actions != null && !actions.isEmpty()) {
                predicates.add(root.get("action").in(actions));
            }
            if (StringUtils.hasText(actorEmail)) {
                String pattern = "%" + actorEmail.trim().toLowerCase() + "%";
                predicates.add(cb.like(cb.lower(root.get("actorEmail")), pattern));
            }
            if (actorEmailsIn != null) {
                if (actorEmailsIn.isEmpty()) {
                    predicates.add(cb.disjunction());
                } else {
                    predicates.add(cb.lower(root.get("actorEmail")).in(actorEmailsIn));
                }
            }
            if (relatedUserId != null) {
                Predicate isActor = cb.equal(root.get("actorUserId"), relatedUserId);
                Predicate isUserTarget = cb.and(
                        cb.equal(root.get("targetType"), "USER"),
                        cb.equal(root.get("targetId"), String.valueOf(relatedUserId))
                );
                if (StringUtils.hasText(relatedUserEmail)) {
                    Predicate isTargetEmail = cb.equal(
                            cb.lower(root.get("actorEmail")),
                            relatedUserEmail.trim().toLowerCase()
                    );
                    predicates.add(cb.or(isActor, isUserTarget, isTargetEmail));
                } else {
                    predicates.add(cb.or(isActor, isUserTarget));
                }
            }
            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), from));
            }
            if (to != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("createdAt"), to));
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }
}

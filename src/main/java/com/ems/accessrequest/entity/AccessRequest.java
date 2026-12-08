package com.ems.accessrequest.entity;

import com.ems.common.BaseEntity;
import com.ems.enums.AccessRequestStatus;
import com.ems.enums.RoleName;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;

/**
 * Visitor request for controlled onboarding into Enterprise EMS.
 */
@Entity
@Table(name = "access_requests")
@Getter
@Setter
@NoArgsConstructor
public class AccessRequest extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(name = "email", nullable = false, length = 150)
    private String email;

    @Column(name = "organization", length = 150)
    private String organization;

    @Column(name = "reason", nullable = false, length = 1000)
    private String reason;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "status", nullable = false, length = 20)
    private AccessRequestStatus status = AccessRequestStatus.PENDING;

    /**
     * Populated only while status is PENDING to guarantee at most one pending request per email at the database level.
     */
    @Column(name = "pending_email_key", unique = true, length = 150)
    private String pendingEmailKey;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "assigned_role", length = 30)
    private RoleName assignedRole;

    @Column(name = "reviewed_by")
    private Long reviewedBy;

    @Column(name = "reviewer_notes", length = 500)
    private String reviewerNotes;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;
}

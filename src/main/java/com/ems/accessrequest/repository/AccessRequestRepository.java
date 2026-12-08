package com.ems.accessrequest.repository;

import com.ems.accessrequest.entity.AccessRequest;
import com.ems.enums.AccessRequestStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AccessRequestRepository extends JpaRepository<AccessRequest, Long> {

    boolean existsByEmailIgnoreCaseAndStatus(String email, AccessRequestStatus status);

    long countByStatus(AccessRequestStatus status);

    Page<AccessRequest> findAllByOrderByCreatedAtDesc(Pageable pageable);

    Page<AccessRequest> findByStatusOrderByCreatedAtDesc(AccessRequestStatus status, Pageable pageable);
}

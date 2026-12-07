package com.ems.leave.repository;

import com.ems.enums.LeaveStatus;
import com.ems.leave.entity.LeaveRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface LeaveRequestRepository extends JpaRepository<LeaveRequest, Long> {

    @EntityGraph(attributePaths = {"employee", "reviewedBy"})
    Page<LeaveRequest> findByEmployeeIdOrderByAppliedAtDesc(Long employeeId, Pageable pageable);

    @EntityGraph(attributePaths = {"employee", "employee.department"})
    Page<LeaveRequest> findByStatusOrderByAppliedAtAsc(LeaveStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"employee", "employee.department", "reviewedBy"})
    Page<LeaveRequest> findAllByOrderByAppliedAtDesc(Pageable pageable);

    @EntityGraph(attributePaths = {"employee", "employee.department", "reviewedBy"})
    Page<LeaveRequest> findByStatusOrderByAppliedAtDesc(LeaveStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"employee", "employee.user", "reviewedBy"})
    Optional<LeaveRequest> findWithDetailsById(Long id);

    @Query("""
            SELECT COUNT(lr) > 0
            FROM LeaveRequest lr
            WHERE lr.employee.id = :employeeId
              AND lr.status IN :activeStatuses
              AND lr.startDate <= :endDate
              AND lr.endDate >= :startDate
            """)
    boolean existsOverlappingLeave(
            @Param("employeeId") Long employeeId,
            @Param("activeStatuses") Collection<LeaveStatus> activeStatuses,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("SELECT lr.status, COUNT(lr) FROM LeaveRequest lr GROUP BY lr.status")
    List<Object[]> countLeaveRequestsByStatus();

    @Query("""
            SELECT FUNCTION('MONTH', lr.startDate),
                   COUNT(lr.id),
                   SUM(CASE WHEN lr.status = com.ems.enums.LeaveStatus.APPROVED THEN 1 ELSE 0 END),
                   SUM(CASE WHEN lr.status = com.ems.enums.LeaveStatus.PENDING THEN 1 ELSE 0 END),
                   SUM(CASE WHEN lr.status = com.ems.enums.LeaveStatus.REJECTED THEN 1 ELSE 0 END),
                   COALESCE(SUM(CASE WHEN lr.status = com.ems.enums.LeaveStatus.APPROVED THEN lr.numberOfDays ELSE 0 END), 0)
            FROM LeaveRequest lr
            WHERE FUNCTION('YEAR', lr.startDate) = :year
            GROUP BY FUNCTION('MONTH', lr.startDate)
            ORDER BY FUNCTION('MONTH', lr.startDate) ASC
            """)
    List<Object[]> findMonthlyLeaveStatsByYear(@Param("year") int year);
}

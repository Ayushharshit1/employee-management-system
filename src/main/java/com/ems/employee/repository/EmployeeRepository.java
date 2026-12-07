package com.ems.employee.repository;

import com.ems.employee.entity.Employee;
import com.ems.enums.EmploymentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface EmployeeRepository extends JpaRepository<Employee, Long>, JpaSpecificationExecutor<Employee> {

    boolean existsByEmployeeCodeIgnoreCase(String employeeCode);

    boolean existsByEmployeeCodeIgnoreCaseAndIdNot(String employeeCode, Long id);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

    boolean existsByUserId(Long userId);

    boolean existsByUserIdAndIdNot(Long userId, Long id);

    long countByDepartmentIdAndEmploymentStatus(Long departmentId, EmploymentStatus employmentStatus);

    long countByDepartmentIdAndEmploymentStatusIn(Long departmentId, Collection<EmploymentStatus> statuses);

    @EntityGraph(attributePaths = {"department", "user"})
    Optional<Employee> findWithDetailsById(Long id);

    @EntityGraph(attributePaths = {"department", "user"})
    Optional<Employee> findWithDetailsByUserId(Long userId);

    @EntityGraph(attributePaths = {"department", "user"})
    Page<Employee> findByDepartmentId(Long departmentId, Pageable pageable);

    @Query("SELECT e.employmentStatus, COUNT(e) FROM Employee e GROUP BY e.employmentStatus")
    List<Object[]> countEmployeesByStatus();

    @Query("""
            SELECT d.id, d.departmentName, d.departmentCode, d.active,
                   COUNT(e.id),
                   SUM(CASE WHEN e.employmentStatus = com.ems.enums.EmploymentStatus.ACTIVE THEN 1 ELSE 0 END)
            FROM Department d
            LEFT JOIN Employee e ON e.department = d
            GROUP BY d.id, d.departmentName, d.departmentCode, d.active
            ORDER BY d.departmentName ASC
            """)
    List<Object[]> countEmployeesByDepartment();

    @Query("""
            SELECT FUNCTION('MONTH', e.dateOfJoining), COUNT(e.id)
            FROM Employee e
            WHERE FUNCTION('YEAR', e.dateOfJoining) = :year
            GROUP BY FUNCTION('MONTH', e.dateOfJoining)
            ORDER BY FUNCTION('MONTH', e.dateOfJoining) ASC
            """)
    List<Object[]> countNewHiresByMonthInYear(@Param("year") int year);

    @Query("SELECT COUNT(e) FROM Employee e WHERE FUNCTION('YEAR', e.dateOfJoining) < :year")
    long countEmployeesJoinedBeforeYear(@Param("year") int year);
}

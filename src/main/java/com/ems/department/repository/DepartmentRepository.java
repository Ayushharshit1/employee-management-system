package com.ems.department.repository;

import com.ems.department.entity.Department;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface DepartmentRepository extends JpaRepository<Department, Long> {

    boolean existsByDepartmentCodeIgnoreCase(String departmentCode);

    boolean existsByDepartmentCodeIgnoreCaseAndIdNot(String departmentCode, Long id);

    Optional<Department> findByDepartmentCodeIgnoreCase(String departmentCode);

    Page<Department> findByActiveTrue(Pageable pageable);
}

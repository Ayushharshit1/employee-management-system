package com.ems.employee.mapper;

import com.ems.department.dto.DepartmentSummaryDto;
import com.ems.department.entity.Department;
import com.ems.employee.dto.EmployeeResponse;
import com.ems.employee.entity.Employee;
import org.springframework.stereotype.Component;

@Component
public class EmployeeMapper {

    public EmployeeResponse toResponse(Employee employee) {
        Department dept = employee.getDepartment();
        DepartmentSummaryDto departmentSummary = new DepartmentSummaryDto(
                dept.getId(),
                dept.getDepartmentName(),
                dept.getDepartmentCode()
        );

        Long linkedUserId = employee.getUser() != null ? employee.getUser().getId() : null;

        return new EmployeeResponse(
                employee.getId(),
                employee.getEmployeeCode(),
                employee.getFirstName(),
                employee.getLastName(),
                employee.getEmail(),
                employee.getPhone(),
                employee.getDateOfBirth(),
                employee.getDateOfJoining(),
                employee.getDesignation(),
                departmentSummary,
                employee.getEmploymentStatus(),
                employee.getAddress(),
                linkedUserId,
                employee.getCreatedAt(),
                employee.getUpdatedAt()
        );
    }
}

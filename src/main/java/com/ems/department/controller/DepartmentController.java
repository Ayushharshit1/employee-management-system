package com.ems.department.controller;

import com.ems.common.ApiResponse;
import com.ems.common.PageResponse;
import com.ems.department.dto.CreateDepartmentRequest;
import com.ems.department.dto.DepartmentResponse;
import com.ems.department.dto.UpdateDepartmentRequest;
import com.ems.department.service.DepartmentService;
import com.ems.employee.dto.EmployeeResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/departments")
@RequiredArgsConstructor
@Tag(name = "Department Management", description = "Department CRUD, deactivation guard, and employee assignment")
public class DepartmentController {

    private final DepartmentService departmentService;

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create a new department (ADMIN only)")
    public ResponseEntity<ApiResponse<DepartmentResponse>> createDepartment(
            @Valid @RequestBody CreateDepartmentRequest request
    ) {
        DepartmentResponse created = departmentService.createDepartment(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Department created successfully", created));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'EMPLOYEE')")
    @Operation(summary = "List departments with pagination and sorting")
    public ResponseEntity<ApiResponse<PageResponse<DepartmentResponse>>> listDepartments(
            @RequestParam(defaultValue = "false") boolean activeOnly,
            @ParameterObject
            @PageableDefault(size = 20, sort = "departmentName", direction = Sort.Direction.ASC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Departments retrieved successfully",
                departmentService.listDepartments(activeOnly, pageable)
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR', 'EMPLOYEE')")
    @Operation(summary = "Get department details by ID")
    public ResponseEntity<ApiResponse<DepartmentResponse>> getDepartmentById(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Department retrieved successfully",
                departmentService.getDepartmentById(id)
        ));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update a department (ADMIN only)")
    public ResponseEntity<ApiResponse<DepartmentResponse>> updateDepartment(
            @PathVariable Long id,
            @Valid @RequestBody UpdateDepartmentRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Department updated successfully",
                departmentService.updateDepartment(id, request)
        ));
    }

    @PatchMapping("/{id}/deactivate")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Deactivate a department if it has no active employees (ADMIN only)")
    public ResponseEntity<ApiResponse<DepartmentResponse>> deactivateDepartment(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Department deactivated successfully",
                departmentService.deactivateDepartment(id)
        ));
    }

    @GetMapping("/{id}/employees")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "List employees belonging to a department (ADMIN or HR)")
    public ResponseEntity<ApiResponse<PageResponse<EmployeeResponse>>> getDepartmentEmployees(
            @PathVariable Long id,
            @ParameterObject
            @PageableDefault(size = 20, sort = "id", direction = Sort.Direction.ASC) Pageable pageable
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Department employees retrieved successfully",
                departmentService.getDepartmentEmployees(id, pageable)
        ));
    }

    @PatchMapping("/{id}/employees/{employeeId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Assign an employee to a department (ADMIN or HR)")
    public ResponseEntity<ApiResponse<EmployeeResponse>> assignEmployee(
            @PathVariable Long id,
            @PathVariable Long employeeId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Employee assigned to department successfully",
                departmentService.assignEmployeeToDepartment(id, employeeId)
        ));
    }
}

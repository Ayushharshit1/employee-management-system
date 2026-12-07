package com.ems.employee.controller;

import com.ems.common.ApiResponse;
import com.ems.common.PageResponse;
import com.ems.employee.dto.CreateEmployeeRequest;
import com.ems.employee.dto.EmployeeLinkStatusDto;
import com.ems.employee.dto.EmployeeResponse;
import com.ems.employee.dto.UpdateEmployeeRequest;
import com.ems.employee.dto.UpdateOwnProfileRequest;
import com.ems.employee.service.EmployeeService;
import com.ems.enums.EmploymentStatus;
import com.ems.security.CustomUserDetails;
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
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
@RequestMapping("/api/v1/employees")
@RequiredArgsConstructor
@Tag(name = "Employee Management", description = "Employee CRUD, search, filtering, and self-profile endpoints")
public class EmployeeController {

    private final EmployeeService employeeService;

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Create a new employee record (ADMIN or HR)")
    public ResponseEntity<ApiResponse<EmployeeResponse>> createEmployee(
            @Valid @RequestBody CreateEmployeeRequest request
    ) {
        EmployeeResponse created = employeeService.createEmployee(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Employee created successfully", created));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "List, search, and filter employees with pagination and sorting (ADMIN or HR)")
    public ResponseEntity<ApiResponse<PageResponse<EmployeeResponse>>> searchEmployees(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(required = false) String designation,
            @RequestParam(required = false) EmploymentStatus status,
            @ParameterObject
            @PageableDefault(size = 20, sort = "id", direction = Sort.Direction.ASC) Pageable pageable
    ) {
        PageResponse<EmployeeResponse> result = employeeService.searchEmployees(
                search, departmentId, designation, status, pageable
        );
        return ResponseEntity.ok(ApiResponse.ok("Employees retrieved successfully", result));
    }

    @GetMapping("/me/status")
    @Operation(summary = "Check whether the logged-in user has a linked employee profile")
    public ResponseEntity<ApiResponse<EmployeeLinkStatusDto>> getOwnLinkStatus(
            @AuthenticationPrincipal CustomUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Profile link status retrieved successfully",
                employeeService.getOwnLinkStatus(principal.getUserId())
        ));
    }

    @GetMapping("/me")
    @Operation(summary = "Get the logged-in employee's own profile")
    public ResponseEntity<ApiResponse<EmployeeResponse>> getOwnProfile(
            @AuthenticationPrincipal CustomUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Own profile retrieved successfully",
                employeeService.getOwnProfile(principal.getUserId())
        ));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get employee by ID (ADMIN/HR for any, EMPLOYEE for self only)")
    public ResponseEntity<ApiResponse<EmployeeResponse>> getEmployeeById(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Employee retrieved successfully",
                employeeService.getEmployeeById(id, principal)
        ));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Update an employee record (ADMIN or HR)")
    public ResponseEntity<ApiResponse<EmployeeResponse>> updateEmployee(
            @PathVariable Long id,
            @Valid @RequestBody UpdateEmployeeRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Employee updated successfully",
                employeeService.updateEmployee(id, request)
        ));
    }

    @PatchMapping("/me")
    @Operation(summary = "Update own permitted personal contact details (phone and address)")
    public ResponseEntity<ApiResponse<EmployeeResponse>> updateOwnProfile(
            @Valid @RequestBody UpdateOwnProfileRequest request,
            @AuthenticationPrincipal CustomUserDetails principal
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Profile updated successfully",
                employeeService.updateOwnProfile(principal.getUserId(), request)
        ));
    }

    @PatchMapping("/{id}/deactivate")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    @Operation(summary = "Deactivate an employee record and disable any linked login account (ADMIN or HR)")
    public ResponseEntity<ApiResponse<EmployeeResponse>> deactivateEmployee(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails principal
    ) {
        boolean isAdmin = principal.hasRole("ROLE_ADMIN");
        return ResponseEntity.ok(ApiResponse.ok(
                "Employee deactivated successfully",
                employeeService.deactivateEmployee(id, principal.getUserId(), isAdmin)
        ));
    }
}

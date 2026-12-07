package com.ems.employee.dto;

import com.ems.enums.EmploymentStatus;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record UpdateEmployeeRequest(
        @NotBlank(message = "Employee code is required")
        @Size(max = 30, message = "Employee code cannot exceed 30 characters")
        String employeeCode,

        @NotBlank(message = "First name is required")
        @Size(max = 80, message = "First name cannot exceed 80 characters")
        String firstName,

        @NotBlank(message = "Last name is required")
        @Size(max = 80, message = "Last name cannot exceed 80 characters")
        String lastName,

        @NotBlank(message = "Email is required")
        @Email(message = "Email must be valid")
        @Size(max = 150, message = "Email cannot exceed 150 characters")
        String email,

        @NotBlank(message = "Phone number is required")
        @Pattern(regexp = "^[+]?[0-9\\-\\s()]{7,20}$", message = "Phone number format is invalid")
        String phone,

        @NotNull(message = "Date of birth is required")
        @Past(message = "Date of birth must be in the past")
        LocalDate dateOfBirth,

        @NotNull(message = "Date of joining is required")
        LocalDate dateOfJoining,

        @NotBlank(message = "Designation is required")
        @Size(max = 100, message = "Designation cannot exceed 100 characters")
        String designation,

        @NotNull(message = "Department ID is required")
        Long departmentId,

        @NotNull(message = "Employment status is required")
        EmploymentStatus employmentStatus,

        @Size(max = 255, message = "Address cannot exceed 255 characters")
        String address,

        Long userId
) {
}

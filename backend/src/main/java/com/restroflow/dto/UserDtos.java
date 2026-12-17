package com.restroflow.dto;

import com.restroflow.enums.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class UserDtos {

    private UserDtos() {
    }

    public record UserResponse(
            Long id,
            String name,
            String email,
            Role role,
            String phone,
            boolean active,
            LocalDateTime createdAt
    ) {
    }

    public record CreateUserRequest(
            @NotBlank(message = "Name is required")
            @Size(max = 120)
            String name,

            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            String email,

            @NotBlank(message = "Password is required")
            @Size(min = 8, max = 72, message = "Password must be 8-72 characters")
            String password,

            @NotNull(message = "Role is required")
            Role role,

            @Size(max = 20)
            String phone
    ) {
    }

    public record UpdateUserRequest(
            @NotBlank(message = "Name is required")
            @Size(max = 120)
            String name,

            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            String email,

            @Size(min = 8, max = 72, message = "Password must be 8-72 characters")
            String password,

            @NotNull(message = "Role is required")
            Role role,

            @Size(max = 20)
            String phone,

            boolean active
    ) {
    }
}

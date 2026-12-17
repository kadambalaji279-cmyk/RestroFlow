package com.restroflow.controller;

import com.restroflow.dto.UserDtos;
import com.restroflow.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Employees")
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class UserController {

    private final UserService userService;

    @Operation(summary = "List all employee accounts")
    @GetMapping
    public ResponseEntity<List<UserDtos.UserResponse>> list() {
        return ResponseEntity.ok(userService.list());
    }

    @Operation(summary = "Create an employee account")
    @PostMapping
    public ResponseEntity<UserDtos.UserResponse> create(@Valid @RequestBody UserDtos.CreateUserRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(userService.create(request));
    }

    @Operation(summary = "Update an employee account, role or active status")
    @PutMapping("/{id}")
    public ResponseEntity<UserDtos.UserResponse> update(@PathVariable Long id,
                                                         @Valid @RequestBody UserDtos.UpdateUserRequest request) {
        return ResponseEntity.ok(userService.update(id, request));
    }
}

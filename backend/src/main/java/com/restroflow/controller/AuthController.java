package com.restroflow.controller;

import com.restroflow.dto.AuthDtos;
import com.restroflow.dto.CommonDtos;
import com.restroflow.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Authentication")
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @Operation(summary = "Login with email and password and receive a JWT")
    @PostMapping("/login")
    public ResponseEntity<AuthDtos.LoginResponse> login(@Valid @RequestBody AuthDtos.LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @Operation(summary = "Get the currently authenticated user")
    @GetMapping("/me")
    public ResponseEntity<AuthDtos.UserInfo> me() {
        return ResponseEntity.ok(authService.me());
    }

    @Operation(summary = "Logout (stateless – the client discards its JWT)")
    @PostMapping("/logout")
    public ResponseEntity<CommonDtos.MessageResponse> logout() {
        return ResponseEntity.ok(new CommonDtos.MessageResponse("Logged out successfully"));
    }
}

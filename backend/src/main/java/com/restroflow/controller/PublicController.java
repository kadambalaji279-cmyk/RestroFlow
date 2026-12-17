package com.restroflow.controller;

import com.restroflow.dto.SettingsDtos;
import com.restroflow.service.SettingsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.Map;

@Tag(name = "Public")
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class PublicController {

    private final SettingsService settingsService;

    @Operation(summary = "Health check")
    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "service", "restroflow-backend",
                "timestamp", LocalDateTime.now().toString()
        ));
    }

    @Operation(summary = "Public restaurant branding used by the login screen")
    @GetMapping("/public/settings")
    public ResponseEntity<SettingsDtos.PublicSettingsResponse> publicSettings() {
        return ResponseEntity.ok(settingsService.getPublicSettings());
    }
}

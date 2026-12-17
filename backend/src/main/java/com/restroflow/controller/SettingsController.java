package com.restroflow.controller;

import com.restroflow.dto.SettingsDtos;
import com.restroflow.service.FileStorageService;
import com.restroflow.service.SettingsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@Tag(name = "Settings")
@RestController
@RequestMapping("/api/settings")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class SettingsController {

    private final SettingsService settingsService;
    private final FileStorageService fileStorageService;

    @Operation(summary = "Get restaurant settings")
    @GetMapping
    public ResponseEntity<SettingsDtos.RestaurantSettingsResponse> get() {
        return ResponseEntity.ok(settingsService.getSettingsResponse());
    }

    @Operation(summary = "Update restaurant details, GST percentage, currency and invoice prefix")
    @PutMapping
    public ResponseEntity<SettingsDtos.RestaurantSettingsResponse> update(
            @Valid @RequestBody SettingsDtos.UpdateSettingsRequest request) {
        return ResponseEntity.ok(settingsService.update(request));
    }

    @Operation(summary = "Upload a restaurant logo")
    @PostMapping(value = "/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SettingsDtos.RestaurantSettingsResponse> uploadLogo(@RequestParam("file") MultipartFile file) {
        String url = fileStorageService.storeImage(file, "branding");
        return ResponseEntity.status(HttpStatus.CREATED).body(settingsService.updateLogo(url));
    }
}

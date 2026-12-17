package com.restroflow.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public final class SettingsDtos {

    private SettingsDtos() {
    }

    public record RestaurantSettingsResponse(
            Long id,
            String restaurantName,
            String address,
            String phone,
            String email,
            String gstNumber,
            BigDecimal gstPercentage,
            String currency,
            String invoicePrefix,
            String logoUrl,
            String footerNote,
            String website
    ) {
    }

    public record UpdateSettingsRequest(
            @NotBlank(message = "Restaurant name is required")
            @Size(max = 120)
            String restaurantName,

            @NotBlank(message = "Address is required")
            @Size(max = 255)
            String address,

            @NotBlank(message = "Phone number is required")
            @Size(max = 30)
            String phone,

            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            @Size(max = 160)
            String email,

            @Size(max = 30)
            String gstNumber,

            @NotNull(message = "GST percentage is required")
            @DecimalMin(value = "0.00", message = "GST cannot be negative")
            @DecimalMax(value = "50.00", message = "GST cannot exceed 50%")
            @Digits(integer = 2, fraction = 2)
            BigDecimal gstPercentage,

            @NotBlank(message = "Currency is required")
            @Size(max = 10)
            String currency,

            @NotBlank(message = "Invoice prefix is required")
            @Pattern(regexp = "^[A-Za-z0-9\\-/]{1,20}$", message = "Use letters, numbers, hyphen or slash only")
            String invoicePrefix,

            @Size(max = 500)
            String logoUrl,

            @Size(max = 300)
            String footerNote,

            @Size(max = 160)
            String website
    ) {
    }

    public record PublicSettingsResponse(
            String restaurantName,
            String address,
            String phone,
            String email,
            String currency,
            BigDecimal gstPercentage,
            String logoUrl
    ) {
    }
}

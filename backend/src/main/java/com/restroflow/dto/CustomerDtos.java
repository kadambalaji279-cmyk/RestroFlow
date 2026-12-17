package com.restroflow.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class CustomerDtos {

    private CustomerDtos() {
    }

    public record CustomerResponse(
            Long id,
            String name,
            String phone,
            String email,
            String address,
            String notes,
            long totalOrders,
            BigDecimal totalSpend,
            LocalDateTime lastVisit,
            LocalDateTime createdAt
    ) {
    }

    public record CustomerRequest(
            @NotBlank(message = "Name is required")
            @Size(max = 120)
            String name,

            @NotBlank(message = "Phone number is required")
            @Pattern(regexp = "^[0-9+\\-\\s]{7,20}$", message = "Enter a valid phone number")
            String phone,

            @Email(message = "Enter a valid email address")
            @Size(max = 160)
            String email,

            @Size(max = 255)
            String address,

            @Size(max = 300)
            String notes
    ) {
    }

    public record CustomerDetailResponse(
            CustomerResponse customer,
            List<OrderDtos.OrderSummaryResponse> orders
    ) {
    }
}

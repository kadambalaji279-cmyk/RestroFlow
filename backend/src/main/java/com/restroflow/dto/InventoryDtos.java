package com.restroflow.dto;

import com.restroflow.enums.InventoryTransactionType;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public final class InventoryDtos {

    private InventoryDtos() {
    }

    public record IngredientResponse(
            Long id,
            String name,
            String unit,
            BigDecimal quantity,
            BigDecimal minimumStock,
            BigDecimal purchasePrice,
            String supplier,
            boolean lowStock,
            BigDecimal stockValue,
            LocalDateTime updatedAt
    ) {
    }

    public record IngredientRequest(
            @NotBlank(message = "Ingredient name is required")
            @Size(max = 100)
            String name,

            @NotBlank(message = "Unit is required")
            @Size(max = 20)
            String unit,

            @NotNull(message = "Quantity is required")
            @DecimalMin(value = "0.000", message = "Quantity cannot be negative")
            @Digits(integer = 9, fraction = 3)
            BigDecimal quantity,

            @NotNull(message = "Minimum stock is required")
            @DecimalMin(value = "0.000", message = "Minimum stock cannot be negative")
            @Digits(integer = 9, fraction = 3)
            BigDecimal minimumStock,

            @NotNull(message = "Purchase price is required")
            @DecimalMin(value = "0.00", message = "Purchase price cannot be negative")
            @Digits(integer = 10, fraction = 2)
            BigDecimal purchasePrice,

            @Size(max = 120)
            String supplier
    ) {
    }

    public record AdjustStockRequest(
            @NotNull(message = "Transaction type is required")
            InventoryTransactionType type,

            @NotNull(message = "Quantity is required")
            @DecimalMin(value = "-999999.999", message = "Quantity is out of range")
            @DecimalMax(value = "999999.999", message = "Quantity is out of range")
            @Digits(integer = 9, fraction = 3)
            BigDecimal quantityChange,

            @Size(max = 255)
            String note
    ) {
    }

    public record InventoryTransactionResponse(
            Long id,
            Long ingredientId,
            String ingredientName,
            String unit,
            InventoryTransactionType type,
            BigDecimal quantityChange,
            BigDecimal balanceAfter,
            String note,
            LocalDateTime createdAt,
            String createdByName
    ) {
    }

    public record InventoryOverview(
            long totalIngredients,
            long lowStockCount,
            BigDecimal totalStockValue,
            java.util.List<IngredientResponse> ingredients
    ) {
    }
}

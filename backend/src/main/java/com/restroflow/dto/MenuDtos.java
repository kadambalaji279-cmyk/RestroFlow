package com.restroflow.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.hibernate.validator.constraints.URL;

import java.math.BigDecimal;
import java.util.List;

public final class MenuDtos {

    private MenuDtos() {
    }

    public record CategoryResponse(
            Long id,
            String name,
            String description,
            String icon,
            String color,
            Integer sortOrder,
            boolean active,
            long itemCount
    ) {
    }

    public record CategoryRequest(
            @NotBlank(message = "Category name is required")
            @Size(max = 80)
            String name,

            @Size(max = 255)
            String description,

            @Size(max = 20)
            String icon,

            @Size(max = 20)
            String color,

            Integer sortOrder,

            boolean active
    ) {
    }

    public record MenuItemResponse(
            Long id,
            String name,
            String description,
            BigDecimal price,
            Long categoryId,
            String categoryName,
            String categoryIcon,
            String imageUrl,
            boolean vegetarian,
            boolean available,
            Integer prepTimeMinutes,
            boolean recipeConfigured
    ) {
    }

    public record MenuItemRequest(
            @NotBlank(message = "Item name is required")
            @Size(max = 120)
            String name,

            @Size(max = 500)
            String description,

            @NotNull(message = "Price is required")
            @DecimalMin(value = "0.01", message = "Price must be greater than zero")
            @Digits(integer = 10, fraction = 2)
            BigDecimal price,

            @NotNull(message = "Category is required")
            Long categoryId,

            @Size(max = 500)
            String imageUrl,

            boolean vegetarian,

            boolean available,

            @Min(value = 1, message = "Prep time must be at least 1 minute")
            @Max(value = 240, message = "Prep time cannot exceed 240 minutes")
            Integer prepTimeMinutes
    ) {
    }

    public record RecipeIngredientResponse(
            Long ingredientId,
            String ingredientName,
            String unit,
            BigDecimal quantity
    ) {
    }

    public record RecipeResponse(
            Long menuItemId,
            String menuItemName,
            String notes,
            List<RecipeIngredientResponse> ingredients
    ) {
    }

    public record RecipeItemRequest(
            @NotNull(message = "Ingredient is required")
            Long ingredientId,

            @NotNull(message = "Quantity is required")
            @DecimalMin(value = "0.001", message = "Quantity must be greater than zero")
            @Digits(integer = 9, fraction = 3)
            BigDecimal quantity
    ) {
    }

    public record SaveRecipeRequest(
            @NotNull(message = "Ingredients list is required")
            @Valid
            List<RecipeItemRequest> ingredients,

            @Size(max = 300)
            String notes
    ) {
    }

    public record UploadResponse(String url) {
    }
}

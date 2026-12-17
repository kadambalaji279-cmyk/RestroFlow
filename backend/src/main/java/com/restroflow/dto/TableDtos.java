package com.restroflow.dto;

import com.restroflow.enums.TableStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public final class TableDtos {

    private TableDtos() {
    }

    public record TableResponse(
            Long id,
            String number,
            Integer capacity,
            String location,
            TableStatus status,
            Long activeOrderId,
            String activeOrderNumber
    ) {
    }

    public record TableRequest(
            @NotBlank(message = "Table number is required")
            @Size(max = 20)
            String number,

            @NotNull(message = "Capacity is required")
            @Min(value = 1, message = "Capacity must be at least 1")
            @Max(value = 30, message = "Capacity cannot exceed 30")
            Integer capacity,

            @Size(max = 80)
            String location
    ) {
    }

    public record UpdateTableStatusRequest(
            @NotNull(message = "Status is required")
            TableStatus status
    ) {
    }
}

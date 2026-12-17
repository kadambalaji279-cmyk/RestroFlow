package com.restroflow.dto;

import com.restroflow.enums.InvoiceStatus;
import com.restroflow.enums.OrderStatus;
import com.restroflow.enums.PaymentStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class OrderDtos {

    private OrderDtos() {
    }

    public record OrderItemRequest(
            @NotNull(message = "Menu item is required")
            Long menuItemId,

            @NotNull(message = "Quantity is required")
            @Min(value = 1, message = "Quantity must be at least 1")
            @Max(value = 99, message = "Quantity cannot exceed 99")
            Integer quantity,

            @Size(max = 300)
            String specialInstructions
    ) {
    }

    public record CreateOrderRequest(
            @NotNull(message = "Table is required")
            Long tableId,

            Long customerId,

            @Size(max = 120)
            String customerName,

            @Size(max = 500)
            String notes,

            @DecimalMin(value = "0.00", message = "Discount cannot be negative")
            @Digits(integer = 10, fraction = 2)
            BigDecimal discountAmount,

            @NotEmpty(message = "Add at least one item to the order")
            @Valid
            List<OrderItemRequest> items
    ) {
    }

    public record QuoteRequest(
            @NotEmpty(message = "Add at least one item to the order")
            @Valid
            List<OrderItemRequest> items,

            @DecimalMin(value = "0.00", message = "Discount cannot be negative")
            @Digits(integer = 10, fraction = 2)
            BigDecimal discountAmount
    ) {
    }

    public record QuoteLine(
            Long menuItemId,
            String name,
            BigDecimal unitPrice,
            int quantity,
            BigDecimal lineTotal,
            boolean vegetarian
    ) {
    }

    public record QuoteResponse(
            BigDecimal subtotal,
            BigDecimal discountAmount,
            BigDecimal taxRate,
            BigDecimal taxAmount,
            BigDecimal totalAmount,
            List<QuoteLine> items
    ) {
    }

    public record UpdateOrderStatusRequest(
            @NotNull(message = "Status is required")
            OrderStatus status
    ) {
    }

    public record OrderItemResponse(
            Long id,
            Long menuItemId,
            String name,
            BigDecimal unitPrice,
            int quantity,
            BigDecimal lineTotal,
            String specialInstructions,
            boolean vegetarian
    ) {
    }

    public record InvoiceSummary(
            Long id,
            String invoiceNumber,
            InvoiceStatus status,
            BigDecimal totalAmount
    ) {
    }

    public record OrderSummaryResponse(
            Long id,
            String orderNumber,
            Long tableId,
            String tableNumber,
            String customerName,
            OrderStatus status,
            PaymentStatus paymentStatus,
            BigDecimal totalAmount,
            long itemCount,
            LocalDateTime createdAt,
            Long invoiceId,
            String invoiceNumber,
            String createdByName
    ) {
    }

    public record OrderResponse(
            Long id,
            String orderNumber,
            Long tableId,
            String tableNumber,
            Long customerId,
            String customerName,
            String createdByName,
            OrderStatus status,
            PaymentStatus paymentStatus,
            BigDecimal subtotal,
            BigDecimal discountAmount,
            BigDecimal taxRate,
            BigDecimal taxAmount,
            BigDecimal totalAmount,
            String notes,
            LocalDateTime createdAt,
            LocalDateTime completedAt,
            List<OrderItemResponse> items,
            InvoiceSummary invoice
    ) {
    }
}

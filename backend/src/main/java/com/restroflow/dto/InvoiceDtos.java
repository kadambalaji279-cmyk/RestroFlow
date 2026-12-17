package com.restroflow.dto;

import com.restroflow.enums.InvoiceStatus;
import com.restroflow.enums.PaymentMethod;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class InvoiceDtos {

    private InvoiceDtos() {
    }

    public record CreateInvoiceRequest(
            @NotNull(message = "Order is required")
            Long orderId
    ) {
    }

    public record InvoiceItemResponse(
            String name,
            int quantity,
            BigDecimal unitPrice,
            BigDecimal lineTotal,
            boolean vegetarian
    ) {
    }

    public record RestaurantInfo(
            String name,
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

    public record InvoiceResponse(
            Long id,
            String invoiceNumber,
            Long orderId,
            String orderNumber,
            String tableNumber,
            String customerName,
            String customerPhone,
            String customerEmail,
            BigDecimal subtotal,
            BigDecimal discountAmount,
            BigDecimal taxRate,
            BigDecimal taxAmount,
            BigDecimal totalAmount,
            InvoiceStatus status,
            LocalDateTime issuedAt,
            LocalDateTime paidAt,
            PaymentMethod paymentMethod,
            String paymentReference,
            String createdByName,
            List<InvoiceItemResponse> items,
            RestaurantInfo restaurant
    ) {
    }

    public record InvoiceSummaryResponse(
            Long id,
            String invoiceNumber,
            Long orderId,
            String orderNumber,
            String tableNumber,
            String customerName,
            BigDecimal subtotal,
            BigDecimal discountAmount,
            BigDecimal taxAmount,
            BigDecimal totalAmount,
            InvoiceStatus status,
            LocalDateTime issuedAt,
            LocalDateTime paidAt,
            PaymentMethod paymentMethod
    ) {
    }

    public record RecordPaymentRequest(
            @NotNull(message = "Payment method is required")
            PaymentMethod method,

            @Size(max = 100)
            String reference,

            @Size(max = 255)
            String notes
    ) {
    }
}

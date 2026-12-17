package com.restroflow.dto;

import com.restroflow.enums.PaymentMethod;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class PaymentDtos {

    private PaymentDtos() {
    }

    public record PaymentResponse(
            Long id,
            Long invoiceId,
            String invoiceNumber,
            Long orderId,
            String orderNumber,
            String tableNumber,
            String customerName,
            BigDecimal amount,
            PaymentMethod method,
            String reference,
            LocalDateTime paidAt,
            String recordedByName,
            String notes
    ) {
    }

    public record MethodTotal(
            PaymentMethod method,
            long count,
            BigDecimal amount
    ) {
    }

    public record PaymentSummary(
            BigDecimal totalCollected,
            long transactionCount,
            List<MethodTotal> byMethod
    ) {
    }
}

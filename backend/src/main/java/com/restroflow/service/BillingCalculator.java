package com.restroflow.service;

import com.restroflow.exception.ApiException;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Single source of truth for invoice arithmetic.
 * Taxes are applied exactly once on the discounted taxable amount.
 */
@Component
public class BillingCalculator {

    public record Totals(
            BigDecimal subtotal,
            BigDecimal discount,
            BigDecimal taxableAmount,
            BigDecimal taxRate,
            BigDecimal taxAmount,
            BigDecimal total
    ) {
    }

    public BigDecimal lineTotal(BigDecimal unitPrice, int quantity) {
        return money(unitPrice.multiply(BigDecimal.valueOf(quantity)));
    }

    public Totals calculate(BigDecimal subtotal, BigDecimal discount, BigDecimal taxRate) {
        BigDecimal safeSubtotal = money(subtotal);
        BigDecimal safeDiscount = money(discount == null ? BigDecimal.ZERO : discount);
        BigDecimal safeRate = taxRate == null ? BigDecimal.ZERO : taxRate;

        if (safeDiscount.compareTo(BigDecimal.ZERO) < 0) {
            throw ApiException.badRequest("Discount cannot be negative");
        }
        if (safeDiscount.compareTo(safeSubtotal) > 0) {
            throw ApiException.badRequest("Discount cannot be greater than the subtotal");
        }
        if (safeRate.compareTo(BigDecimal.ZERO) < 0) {
            throw ApiException.badRequest("Tax rate cannot be negative");
        }

        BigDecimal taxable = safeSubtotal.subtract(safeDiscount);
        BigDecimal tax = money(taxable.multiply(safeRate)
                .divide(BigDecimal.valueOf(100), 6, RoundingMode.HALF_UP));
        BigDecimal total = money(taxable.add(tax));
        return new Totals(safeSubtotal, safeDiscount, money(taxable), safeRate, tax, total);
    }

    public BigDecimal money(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(2, RoundingMode.HALF_UP);
    }
}

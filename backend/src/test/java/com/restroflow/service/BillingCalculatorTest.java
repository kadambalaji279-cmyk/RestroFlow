package com.restroflow.service;

import com.restroflow.exception.ApiException;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class BillingCalculatorTest {

    private final BillingCalculator calculator = new BillingCalculator();

    @Test
    void lineTotalMultipliesAndRoundsToPaise() {
        assertThat(calculator.lineTotal(new BigDecimal("320.00"), 2)).isEqualByComparingTo("640.00");
        assertThat(calculator.lineTotal(new BigDecimal("99.99"), 3)).isEqualByComparingTo("299.97");
        assertThat(calculator.lineTotal(new BigDecimal("19.999"), 1)).isEqualByComparingTo("20.00");
    }

    @Test
    void appliesTaxOnceOnDiscountedAmount() {
        BillingCalculator.Totals totals =
                calculator.calculate(new BigDecimal("1000.00"), new BigDecimal("100.00"), new BigDecimal("5"));

        assertThat(totals.subtotal()).isEqualByComparingTo("1000.00");
        assertThat(totals.discount()).isEqualByComparingTo("100.00");
        assertThat(totals.taxableAmount()).isEqualByComparingTo("900.00");
        assertThat(totals.taxAmount()).isEqualByComparingTo("45.00");
        assertThat(totals.total()).isEqualByComparingTo("945.00");
    }

    @Test
    void taxIsNotAppliedTwice() {
        // 5% of 549.10 is 27.455 -> 27.46; the total must be taxable + tax, never tax on the taxed total
        BillingCalculator.Totals totals =
                calculator.calculate(new BigDecimal("578.00"), new BigDecimal("28.90"), new BigDecimal("5"));

        assertThat(totals.taxableAmount()).isEqualByComparingTo("549.10");
        assertThat(totals.taxAmount()).isEqualByComparingTo("27.46");
        assertThat(totals.total()).isEqualByComparingTo("576.56");
    }

    @Test
    void roundsTaxHalfUp() {
        BillingCalculator.Totals totals =
                calculator.calculate(new BigDecimal("19.99"), BigDecimal.ZERO, new BigDecimal("18"));

        assertThat(totals.taxAmount()).isEqualByComparingTo("3.60");
        assertThat(totals.total()).isEqualByComparingTo("23.59");
    }

    @Test
    void treatsNullDiscountAndRateAsZero() {
        BillingCalculator.Totals totals = calculator.calculate(new BigDecimal("250.00"), null, null);

        assertThat(totals.discount()).isEqualByComparingTo("0.00");
        assertThat(totals.taxAmount()).isEqualByComparingTo("0.00");
        assertThat(totals.total()).isEqualByComparingTo("250.00");
    }

    @Test
    void rejectsInvalidDiscountAndRate() {
        assertThatThrownBy(() -> calculator.calculate(new BigDecimal("100.00"), new BigDecimal("-1"), BigDecimal.ZERO))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> calculator.calculate(new BigDecimal("100.00"), new BigDecimal("100.01"), BigDecimal.ZERO))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> calculator.calculate(new BigDecimal("100.00"), BigDecimal.ZERO, new BigDecimal("-1")))
                .isInstanceOf(ApiException.class);
    }

    @Test
    void moneyNormalisesScaleAndNull() {
        assertThat(calculator.money(null)).isEqualByComparingTo("0.00");
        assertThat(calculator.money(new BigDecimal("1.005"))).isEqualByComparingTo("1.01");
        assertThat(calculator.money(new BigDecimal("2.5"))).isEqualByComparingTo("2.50");
    }
}

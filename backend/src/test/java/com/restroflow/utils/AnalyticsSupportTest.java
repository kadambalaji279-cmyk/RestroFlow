package com.restroflow.utils;

import com.restroflow.dto.CommonDtos.ChartPoint;
import com.restroflow.entity.Payment;
import com.restroflow.entity.RestaurantOrder;
import com.restroflow.enums.OrderStatus;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class AnalyticsSupportTest {

    private static final LocalDate START = LocalDate.of(2026, 12, 1);
    private static final LocalDate END = LocalDate.of(2026, 12, 3);

    private Payment payment(String amount, LocalDateTime paidAt) {
        Payment p = new Payment();
        p.setAmount(new BigDecimal(amount));
        p.setPaidAt(paidAt);
        return p;
    }

    private RestaurantOrder order(OrderStatus status, LocalDateTime createdAt) {
        RestaurantOrder o = new RestaurantOrder();
        o.setStatus(status);
        o.setCreatedAt(createdAt);
        return o;
    }

    @Test
    void buildsDailyBucketsWithRevenueAndOrderCounts() {
        List<Payment> payments = List.of(
                payment("100.00", START.atTime(12, 0)),
                payment("50.25", START.atTime(19, 30)),
                payment("75.00", START.plusDays(2).atTime(9, 0)));
        List<RestaurantOrder> orders = List.of(
                order(OrderStatus.COMPLETED, START.atTime(12, 5)),
                order(OrderStatus.CONFIRMED, START.atTime(19, 35)),
                order(OrderStatus.CANCELLED, START.atTime(20, 0)),
                order(OrderStatus.COMPLETED, START.plusDays(2).atTime(9, 5)));

        List<ChartPoint> points = AnalyticsSupport.salesSeries(START, END, payments, orders, 31);

        assertThat(points).hasSize(3);
        assertThat(points.get(0).label()).isEqualTo("01 Dec");
        assertThat(points.get(0).value()).isEqualByComparingTo("150.25");
        assertThat(points.get(0).count()).isEqualTo(2); // the cancelled order is excluded
        assertThat(points.get(1).value()).isEqualByComparingTo("0.00");
        assertThat(points.get(1).count()).isZero();
        assertThat(points.get(2).value()).isEqualByComparingTo("75.00");
        assertThat(points.get(2).count()).isEqualTo(1);
    }

    @Test
    void countsPaymentsWhenOrdersAreNotSupplied() {
        List<Payment> payments = List.of(
                payment("10.00", START.atTime(8, 0)),
                payment("20.00", START.atTime(8, 30)));

        List<ChartPoint> points = AnalyticsSupport.salesSeries(START, END, payments, null, 31);

        assertThat(points.get(0).count()).isEqualTo(2);
        assertThat(points.get(1).count()).isZero();
    }

    @Test
    void rollsIntoMonthlyBucketsForLongRanges() {
        List<Payment> payments = List.of(
                payment("100.00", LocalDate.of(2026, 1, 15).atTime(10, 0)),
                payment("200.00", LocalDate.of(2026, 2, 20).atTime(10, 0)));

        List<ChartPoint> points = AnalyticsSupport.salesSeries(
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 3, 15), payments, null, 31);

        assertThat(points).hasSize(3);
        assertThat(points.get(0).label()).isEqualTo("Jan 26");
        assertThat(points.get(0).value()).isEqualByComparingTo("100.00");
        assertThat(points.get(1).value()).isEqualByComparingTo("200.00");
        assertThat(points.get(2).value()).isEqualByComparingTo("0.00");
    }

    @Test
    void moneyRoundsHalfUpAndHandlesNull() {
        assertThat(AnalyticsSupport.money(null)).isEqualByComparingTo("0.00");
        assertThat(AnalyticsSupport.money(new BigDecimal("1.005"))).isEqualByComparingTo("1.01");
    }
}

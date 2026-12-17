package com.restroflow.utils;

import com.restroflow.dto.CommonDtos.ChartPoint;
import com.restroflow.entity.Payment;
import com.restroflow.entity.RestaurantOrder;
import com.restroflow.enums.OrderStatus;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Aggregates raw payment and order rows into chart-ready buckets in Java so the
 * queries stay portable across MySQL versions.
 */
public final class AnalyticsSupport {

    private static final DateTimeFormatter DAY_LABEL = DateTimeFormatter.ofPattern("dd MMM");
    private static final DateTimeFormatter MONTH_LABEL = DateTimeFormatter.ofPattern("MMM yy");

    private AnalyticsSupport() {
    }

    public static List<ChartPoint> salesSeries(LocalDate start, LocalDate end, List<Payment> payments,
                                               Collection<RestaurantOrder> orders, int maxDailyBuckets) {
        long days = ChronoUnit.DAYS.between(start, end) + 1;
        Map<LocalDate, BigDecimal> revenueByDate = new HashMap<>();
        Map<LocalDate, Long> paymentCountByDate = new HashMap<>();
        for (Payment payment : payments) {
            LocalDate date = payment.getPaidAt().toLocalDate();
            revenueByDate.merge(date, payment.getAmount(), BigDecimal::add);
            paymentCountByDate.merge(date, 1L, Long::sum);
        }

        Map<LocalDate, Long> orderCountByDate = new HashMap<>();
        if (orders != null) {
            for (RestaurantOrder order : orders) {
                if (order.getStatus() != OrderStatus.CANCELLED) {
                    orderCountByDate.merge(order.getCreatedAt().toLocalDate(), 1L, Long::sum);
                }
            }
        }

        List<ChartPoint> points = new ArrayList<>();
        if (days <= maxDailyBuckets) {
            for (LocalDate date = start; !date.isAfter(end); date = date.plusDays(1)) {
                BigDecimal revenue = money(revenueByDate.getOrDefault(date, BigDecimal.ZERO));
                long count = orders == null ? paymentCountByDate.getOrDefault(date, 0L)
                        : orderCountByDate.getOrDefault(date, 0L);
                points.add(new ChartPoint(date.format(DAY_LABEL), revenue, count));
            }
            return points;
        }

        YearMonth firstMonth = YearMonth.from(start);
        YearMonth lastMonth = YearMonth.from(end);
        for (YearMonth month = firstMonth; !month.isAfter(lastMonth); month = month.plusMonths(1)) {
            final YearMonth bucket = month;
            BigDecimal revenue = BigDecimal.ZERO;
            long count;
            if (orders == null) {
                count = paymentCountByDate.entrySet().stream()
                        .filter(e -> YearMonth.from(e.getKey()).equals(bucket))
                        .mapToLong(Map.Entry::getValue).sum();
            } else {
                count = orderCountByDate.entrySet().stream()
                        .filter(e -> YearMonth.from(e.getKey()).equals(bucket))
                        .mapToLong(Map.Entry::getValue).sum();
            }
            for (Map.Entry<LocalDate, BigDecimal> entry : revenueByDate.entrySet()) {
                if (YearMonth.from(entry.getKey()).equals(bucket)) {
                    revenue = revenue.add(entry.getValue());
                }
            }
            points.add(new ChartPoint(bucket.format(MONTH_LABEL), money(revenue), count));
        }
        return points;
    }

    public static BigDecimal money(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(2, RoundingMode.HALF_UP);
    }
}

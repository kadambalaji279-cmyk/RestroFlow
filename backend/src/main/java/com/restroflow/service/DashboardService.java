package com.restroflow.service;

import com.restroflow.dto.CommonDtos;
import com.restroflow.dto.DashboardDtos;
import com.restroflow.dto.OrderDtos;
import com.restroflow.entity.Invoice;
import com.restroflow.entity.Payment;
import com.restroflow.entity.RestaurantOrder;
import com.restroflow.enums.InvoiceStatus;
import com.restroflow.enums.OrderStatus;
import com.restroflow.enums.PaymentStatus;
import com.restroflow.enums.TableStatus;
import com.restroflow.exception.ApiException;
import com.restroflow.mapper.DtoMapper;
import com.restroflow.repository.*;
import com.restroflow.utils.AnalyticsSupport;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final RestaurantOrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final InvoiceRepository invoiceRepository;
    private final PaymentRepository paymentRepository;
    private final RestaurantTableRepository tableRepository;
    private final CustomerRepository customerRepository;
    private final IngredientRepository ingredientRepository;
    private final DtoMapper mapper;

    @Transactional(readOnly = true)
    public DashboardDtos.DashboardResponse get(LocalDate from, LocalDate to) {
        LocalDate end = to != null ? to : LocalDate.now();
        LocalDate start = from != null ? from : end;
        if (start.isAfter(end)) {
            throw ApiException.badRequest("The start date must be on or before the end date");
        }
        if (ChronoUnit.DAYS.between(start, end) > 366) {
            throw ApiException.badRequest("Date range cannot exceed 366 days");
        }
        LocalDateTime startDt = start.atStartOfDay();
        LocalDateTime endDt = end.atTime(LocalTime.MAX);

        List<Payment> payments = paymentRepository.findByPaidAtBetweenOrderByPaidAtDesc(startDt, endDt);
        BigDecimal revenue = payments.stream().map(Payment::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);

        long totalOrders = orderRepository.countByCreatedAtBetweenAndStatusNot(startDt, endDt, OrderStatus.CANCELLED);
        BigDecimal orderValue = orderRepository.sumOrderValueForRange(startDt, endDt);
        BigDecimal averageOrderValue = totalOrders == 0 ? BigDecimal.ZERO
                : orderValue.divide(BigDecimal.valueOf(totalOrders), 2, RoundingMode.HALF_UP);
        long paidOrders = orderRepository.countByPaymentStatusAndStatusNotAndCreatedAtBetween(
                PaymentStatus.PAID, OrderStatus.CANCELLED, startDt, endDt);
        long cancelledOrders = orderRepository.countByStatusAndCreatedAtBetween(OrderStatus.CANCELLED, startDt, endDt);

        DashboardDtos.DashboardSummary summary = new DashboardDtos.DashboardSummary(
                AnalyticsSupport.money(revenue),
                totalOrders,
                tableRepository.countByStatus(TableStatus.OCCUPIED),
                averageOrderValue,
                AnalyticsSupport.money(orderRepository.sumPendingPayments()),
                customerRepository.count(),
                paidOrders,
                cancelledOrders,
                tableRepository.countByStatus(TableStatus.AVAILABLE),
                tableRepository.countByStatus(TableStatus.OCCUPIED),
                tableRepository.countByStatus(TableStatus.RESERVED),
                AnalyticsSupport.money(invoiceRepository.sumPaidTax(startDt, endDt)),
                AnalyticsSupport.money(invoiceRepository.sumPaidDiscount(startDt, endDt))
        );

        List<CommonDtos.ChartPoint> dailyRevenue = AnalyticsSupport.salesSeries(start, end, payments, null, 45);
        List<CommonDtos.ChartPoint> weeklySales = weeklySeries();
        List<CommonDtos.ChartPoint> monthlyRevenue = monthlySeries();

        List<CommonDtos.ChartPoint> categoryDistribution = orderItemRepository.categorySales(startDt, endDt).stream()
                .map(row -> new CommonDtos.ChartPoint((String) row[0],
                        AnalyticsSupport.money((BigDecimal) row[2]), ((Number) row[1]).longValue()))
                .toList();

        List<CommonDtos.ChartPoint> paymentDistribution = paymentRepository.statsByMethod(startDt, endDt).stream()
                .map(row -> new CommonDtos.ChartPoint(((com.restroflow.enums.PaymentMethod) row[0]).name(),
                        AnalyticsSupport.money((BigDecimal) row[2]), ((Number) row[1]).longValue()))
                .sorted((a, b) -> b.value().compareTo(a.value()))
                .toList();

        List<RestaurantOrder> recent = orderRepository.findByCreatedAtBetweenAndStatusNotOrderByCreatedAtDesc(
                startDt, endDt, OrderStatus.CANCELLED, PageRequest.of(0, 6));
        List<Long> recentIds = recent.stream().map(RestaurantOrder::getId).toList();
        Map<Long, Invoice> invoicesByOrder = recentIds.isEmpty() ? Map.of()
                : invoiceRepository.findByOrderIdIn(recentIds).stream()
                .collect(Collectors.toMap(inv -> inv.getOrder().getId(), Function.identity(), (a, b) -> a));
        List<OrderDtos.OrderSummaryResponse> recentOrders = recent.stream()
                .map(order -> mapper.toOrderSummary(order, invoicesByOrder.get(order.getId())))
                .toList();

        List<DashboardDtos.PopularItem> popularItems = orderItemRepository
                .topSellingItems(startDt, endDt, PageRequest.of(0, 5)).stream()
                .map(row -> new DashboardDtos.PopularItem((String) row[0],
                        ((Number) row[1]).longValue(), AnalyticsSupport.money((BigDecimal) row[2])))
                .toList();

        return new DashboardDtos.DashboardResponse(
                start,
                end,
                summary,
                dailyRevenue,
                weeklySales,
                monthlyRevenue,
                categoryDistribution,
                paymentDistribution,
                recentOrders,
                popularItems,
                ingredientRepository.findLowStock().stream().map(mapper::toIngredient).toList(),
                payments.stream().limit(6).map(mapper::toPayment).toList()
        );
    }

    private List<CommonDtos.ChartPoint> weeklySeries() {
        LocalDate today = LocalDate.now();
        LocalDate currentWeekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate firstWeekStart = currentWeekStart.minusWeeks(7);
        List<Payment> payments = paymentRepository.findByPaidAtBetweenOrderByPaidAtDesc(
                firstWeekStart.atStartOfDay(), today.atTime(LocalTime.MAX));

        Map<LocalDate, BigDecimal> sums = new HashMap<>();
        Map<LocalDate, Long> counts = new HashMap<>();
        for (Payment payment : payments) {
            LocalDate week = payment.getPaidAt().toLocalDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            sums.merge(week, payment.getAmount(), BigDecimal::add);
            counts.merge(week, 1L, Long::sum);
        }
        List<CommonDtos.ChartPoint> points = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            LocalDate week = firstWeekStart.plusWeeks(i);
            points.add(new CommonDtos.ChartPoint(week.format(java.time.format.DateTimeFormatter.ofPattern("dd MMM")),
                    AnalyticsSupport.money(sums.getOrDefault(week, BigDecimal.ZERO)),
                    counts.getOrDefault(week, 0L)));
        }
        return points;
    }

    private List<CommonDtos.ChartPoint> monthlySeries() {
        LocalDate today = LocalDate.now();
        YearMonth current = YearMonth.from(today);
        YearMonth first = current.minusMonths(5);
        List<Payment> payments = paymentRepository.findByPaidAtBetweenOrderByPaidAtDesc(
                first.atDay(1).atStartOfDay(), today.atTime(LocalTime.MAX));

        Map<YearMonth, BigDecimal> sums = new HashMap<>();
        Map<YearMonth, Long> counts = new HashMap<>();
        for (Payment payment : payments) {
            YearMonth month = YearMonth.from(payment.getPaidAt());
            sums.merge(month, payment.getAmount(), BigDecimal::add);
            counts.merge(month, 1L, Long::sum);
        }
        List<CommonDtos.ChartPoint> points = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            YearMonth month = first.plusMonths(i);
            points.add(new CommonDtos.ChartPoint(month.format(java.time.format.DateTimeFormatter.ofPattern("MMM yy")),
                    AnalyticsSupport.money(sums.getOrDefault(month, BigDecimal.ZERO)),
                    counts.getOrDefault(month, 0L)));
        }
        return points;
    }
}

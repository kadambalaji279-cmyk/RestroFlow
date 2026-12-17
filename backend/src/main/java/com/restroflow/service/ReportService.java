package com.restroflow.service;

import com.restroflow.dto.CommonDtos;
import com.restroflow.dto.DashboardDtos;
import com.restroflow.dto.ReportDtos;
import com.restroflow.entity.Payment;
import com.restroflow.entity.RestaurantOrder;
import com.restroflow.enums.InvoiceStatus;
import com.restroflow.enums.OrderStatus;
import com.restroflow.enums.PaymentMethod;
import com.restroflow.enums.PaymentStatus;
import com.restroflow.exception.ApiException;
import com.restroflow.repository.*;
import com.restroflow.utils.AnalyticsSupport;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ReportService {

    private final RestaurantOrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final InvoiceRepository invoiceRepository;
    private final PaymentRepository paymentRepository;

    @Transactional(readOnly = true)
    public ReportDtos.ReportResponse get(LocalDate from, LocalDate to) {
        LocalDate end = to != null ? to : LocalDate.now();
        LocalDate start = from != null ? from : end.minusDays(29);
        if (start.isAfter(end)) {
            throw ApiException.badRequest("The start date must be on or before the end date");
        }
        if (ChronoUnit.DAYS.between(start, end) > 366) {
            throw ApiException.badRequest("Date range cannot exceed 366 days");
        }
        LocalDateTime startDt = start.atStartOfDay();
        LocalDateTime endDt = end.atTime(LocalTime.MAX);

        List<Payment> payments = paymentRepository.findByPaidAtBetweenOrderByPaidAtDesc(startDt, endDt);
        List<RestaurantOrder> orders = orderRepository.findByCreatedAtBetween(startDt, endDt);

        long totalOrders = orders.stream().filter(o -> o.getStatus() != OrderStatus.CANCELLED).count();
        BigDecimal orderValue = orders.stream()
                .filter(o -> o.getStatus() != OrderStatus.CANCELLED)
                .map(RestaurantOrder::getTotalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal revenueCollected = payments.stream().map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        long paidOrders = orders.stream()
                .filter(o -> o.getStatus() != OrderStatus.CANCELLED && o.getPaymentStatus() == PaymentStatus.PAID)
                .count();
        long cancelledOrders = orders.stream().filter(o -> o.getStatus() == OrderStatus.CANCELLED).count();
        BigDecimal averageOrderValue = totalOrders == 0 ? BigDecimal.ZERO
                : orderValue.divide(BigDecimal.valueOf(totalOrders), 2, RoundingMode.HALF_UP);

        ReportDtos.ReportSummary summary = new ReportDtos.ReportSummary(
                AnalyticsSupport.money(revenueCollected),
                AnalyticsSupport.money(orderValue),
                totalOrders,
                paidOrders,
                cancelledOrders,
                averageOrderValue,
                AnalyticsSupport.money(invoiceRepository.sumPaidTax(startDt, endDt)),
                AnalyticsSupport.money(invoiceRepository.sumPaidDiscount(startDt, endDt)),
                invoiceRepository.countByIssuedAtBetween(startDt, endDt),
                invoiceRepository.countByStatusAndIssuedAtBetween(InvoiceStatus.PAID, startDt, endDt),
                invoiceRepository.countByStatusAndIssuedAtBetween(InvoiceStatus.UNPAID, startDt, endDt)
        );

        List<CommonDtos.ChartPoint> dailySales = AnalyticsSupport.salesSeries(start, end, payments, orders, 62);

        List<DashboardDtos.PopularItem> bestSellers = orderItemRepository
                .topSellingItems(startDt, endDt, PageRequest.of(0, 8)).stream()
                .map(row -> new DashboardDtos.PopularItem((String) row[0],
                        ((Number) row[1]).longValue(), AnalyticsSupport.money((BigDecimal) row[2])))
                .toList();

        List<CommonDtos.ChartPoint> categoryRevenue = orderItemRepository.categorySales(startDt, endDt).stream()
                .map(row -> new CommonDtos.ChartPoint((String) row[0],
                        AnalyticsSupport.money((BigDecimal) row[2]), ((Number) row[1]).longValue()))
                .toList();

        Map<PaymentMethod, Object[]> methodRows = new EnumMap<>(PaymentMethod.class);
        paymentRepository.statsByMethod(startDt, endDt).forEach(row -> methodRows.put((PaymentMethod) row[0], row));
        List<CommonDtos.ChartPoint> paymentMethods = new ArrayList<>();
        for (PaymentMethod method : PaymentMethod.values()) {
            Object[] row = methodRows.get(method);
            long count = row == null ? 0 : ((Number) row[1]).longValue();
            BigDecimal amount = row == null ? BigDecimal.ZERO : (BigDecimal) row[2];
            paymentMethods.add(new CommonDtos.ChartPoint(method.name(), AnalyticsSupport.money(amount), count));
        }

        List<CommonDtos.ChartPoint> statusBreakdown = orderRepository.countByStatusInRange(startDt, endDt).stream()
                .map(row -> {
                    OrderStatus status = (OrderStatus) row[0];
                    long count = ((Number) row[1]).longValue();
                    return new CommonDtos.ChartPoint(status.name(), BigDecimal.valueOf(count), count);
                })
                .toList();

        List<ReportDtos.TopCustomer> topCustomers = orderRepository
                .topCustomers(startDt, endDt, PageRequest.of(0, 5)).stream()
                .map(row -> new ReportDtos.TopCustomer((String) row[0],
                        ((Number) row[1]).longValue(), AnalyticsSupport.money((BigDecimal) row[2])))
                .toList();

        return new ReportDtos.ReportResponse(start, end, summary, dailySales, bestSellers, categoryRevenue,
                paymentMethods, statusBreakdown, topCustomers);
    }
}

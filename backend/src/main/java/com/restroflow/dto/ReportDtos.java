package com.restroflow.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class ReportDtos {

    private ReportDtos() {
    }

    public record ReportSummary(
            BigDecimal revenueCollected,
            BigDecimal orderValue,
            long totalOrders,
            long paidOrders,
            long cancelledOrders,
            BigDecimal averageOrderValue,
            BigDecimal taxCollected,
            BigDecimal discountGiven,
            long totalInvoices,
            long paidInvoices,
            long unpaidInvoices
    ) {
    }

    public record TopCustomer(
            String name,
            long orders,
            BigDecimal spend
    ) {
    }

    public record ReportResponse(
            LocalDate from,
            LocalDate to,
            ReportSummary summary,
            List<CommonDtos.ChartPoint> dailySales,
            List<DashboardDtos.PopularItem> bestSellers,
            List<CommonDtos.ChartPoint> categoryRevenue,
            List<CommonDtos.ChartPoint> paymentMethods,
            List<CommonDtos.ChartPoint> statusBreakdown,
            List<TopCustomer> topCustomers
    ) {
    }
}

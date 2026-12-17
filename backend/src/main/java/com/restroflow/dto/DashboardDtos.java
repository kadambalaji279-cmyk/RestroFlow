package com.restroflow.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class DashboardDtos {

    private DashboardDtos() {
    }

    public record DashboardSummary(
            BigDecimal revenue,
            long totalOrders,
            long activeTables,
            BigDecimal averageOrderValue,
            BigDecimal pendingPayments,
            long totalCustomers,
            long paidOrders,
            long cancelledOrders,
            long availableTables,
            long occupiedTables,
            long reservedTables,
            BigDecimal totalTax,
            BigDecimal totalDiscount
    ) {
    }

    public record PopularItem(
            String name,
            long quantity,
            BigDecimal revenue
    ) {
    }

    public record DashboardResponse(
            LocalDate from,
            LocalDate to,
            DashboardSummary summary,
            List<CommonDtos.ChartPoint> dailyRevenue,
            List<CommonDtos.ChartPoint> weeklySales,
            List<CommonDtos.ChartPoint> monthlyRevenue,
            List<CommonDtos.ChartPoint> categoryDistribution,
            List<CommonDtos.ChartPoint> paymentDistribution,
            List<OrderDtos.OrderSummaryResponse> recentOrders,
            List<PopularItem> popularItems,
            List<InventoryDtos.IngredientResponse> lowStock,
            List<PaymentDtos.PaymentResponse> recentPayments
    ) {
    }
}

package com.restroflow.mapper;

import com.restroflow.dto.*;
import com.restroflow.entity.*;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Component
public class DtoMapper {

    public AuthDtos.UserInfo toUserInfo(User user) {
        return new AuthDtos.UserInfo(user.getId(), user.getName(), user.getEmail(), user.getRole(), user.getPhone());
    }

    public UserDtos.UserResponse toUser(User user) {
        return new UserDtos.UserResponse(user.getId(), user.getName(), user.getEmail(), user.getRole(),
                user.getPhone(), user.isActive(), user.getCreatedAt());
    }

    public TableDtos.TableResponse toTable(RestaurantTable table, RestaurantOrder activeOrder) {
        return new TableDtos.TableResponse(table.getId(), table.getNumber(), table.getCapacity(),
                table.getLocation(), table.getStatus(),
                activeOrder == null ? null : activeOrder.getId(),
                activeOrder == null ? null : activeOrder.getOrderNumber());
    }

    public MenuDtos.CategoryResponse toCategory(Category category, long itemCount) {
        return new MenuDtos.CategoryResponse(category.getId(), category.getName(), category.getDescription(),
                category.getIcon(), category.getColor(), category.getSortOrder(), category.isActive(), itemCount);
    }

    public MenuDtos.MenuItemResponse toMenuItem(MenuItem item, boolean recipeConfigured) {
        return new MenuDtos.MenuItemResponse(item.getId(), item.getName(), item.getDescription(), item.getPrice(),
                item.getCategory().getId(), item.getCategory().getName(), item.getCategory().getIcon(),
                item.getImageUrl(), item.isVegetarian(), item.isAvailable(), item.getPrepTimeMinutes(),
                recipeConfigured);
    }

    public MenuDtos.RecipeResponse toRecipe(Recipe recipe) {
        List<MenuDtos.RecipeIngredientResponse> ingredients = recipe.getIngredients().stream()
                .map(ri -> new MenuDtos.RecipeIngredientResponse(ri.getIngredient().getId(),
                        ri.getIngredient().getName(), ri.getIngredient().getUnit(), ri.getQuantity()))
                .toList();
        return new MenuDtos.RecipeResponse(recipe.getMenuItem().getId(), recipe.getMenuItem().getName(),
                recipe.getNotes(), ingredients);
    }

    public CustomerDtos.CustomerResponse toCustomer(Customer customer, long totalOrders, BigDecimal totalSpend,
                                                    java.time.LocalDateTime lastVisit) {
        return new CustomerDtos.CustomerResponse(customer.getId(), customer.getName(), customer.getPhone(),
                customer.getEmail(), customer.getAddress(), customer.getNotes(), totalOrders,
                money(totalSpend), lastVisit, customer.getCreatedAt());
    }

    public OrderDtos.OrderItemResponse toOrderItem(OrderItem item) {
        return new OrderDtos.OrderItemResponse(item.getId(), item.getMenuItem().getId(), item.getItemName(),
                item.getUnitPrice(), item.getQuantity(), item.getLineTotal(), item.getSpecialInstructions(),
                item.isVegetarian());
    }

    public OrderDtos.OrderSummaryResponse toOrderSummary(RestaurantOrder order, Invoice invoice) {
        return new OrderDtos.OrderSummaryResponse(
                order.getId(),
                order.getOrderNumber(),
                order.getTable().getId(),
                order.getTable().getNumber(),
                order.getCustomerName(),
                order.getStatus(),
                order.getPaymentStatus(),
                order.getTotalAmount(),
                order.getItems() == null ? 0 : order.getItems().size(),
                order.getCreatedAt(),
                invoice == null ? null : invoice.getId(),
                invoice == null ? null : invoice.getInvoiceNumber(),
                order.getCreatedBy() == null ? null : order.getCreatedBy().getName()
        );
    }

    public OrderDtos.OrderResponse toOrder(RestaurantOrder order, Invoice invoice) {
        List<OrderDtos.OrderItemResponse> items = order.getItems().stream().map(this::toOrderItem).toList();
        OrderDtos.InvoiceSummary invoiceSummary = invoice == null ? null
                : new OrderDtos.InvoiceSummary(invoice.getId(), invoice.getInvoiceNumber(),
                invoice.getStatus(), invoice.getTotalAmount());
        return new OrderDtos.OrderResponse(
                order.getId(),
                order.getOrderNumber(),
                order.getTable().getId(),
                order.getTable().getNumber(),
                order.getCustomer() == null ? null : order.getCustomer().getId(),
                order.getCustomerName(),
                order.getCreatedBy() == null ? null : order.getCreatedBy().getName(),
                order.getStatus(),
                order.getPaymentStatus(),
                order.getSubtotal(),
                order.getDiscountAmount(),
                order.getTaxRate(),
                order.getTaxAmount(),
                order.getTotalAmount(),
                order.getNotes(),
                order.getCreatedAt(),
                order.getCompletedAt(),
                items,
                invoiceSummary
        );
    }

    public InvoiceDtos.InvoiceSummaryResponse toInvoiceSummary(Invoice invoice, Payment payment) {
        return new InvoiceDtos.InvoiceSummaryResponse(
                invoice.getId(),
                invoice.getInvoiceNumber(),
                invoice.getOrder().getId(),
                invoice.getOrder().getOrderNumber(),
                invoice.getTableNumber(),
                invoice.getCustomerName(),
                invoice.getSubtotal(),
                invoice.getDiscountAmount(),
                invoice.getTaxAmount(),
                invoice.getTotalAmount(),
                invoice.getStatus(),
                invoice.getIssuedAt(),
                invoice.getPaidAt(),
                payment == null ? null : payment.getMethod()
        );
    }

    public InvoiceDtos.InvoiceResponse toInvoice(Invoice invoice, Payment payment, RestaurantSettings settings) {
        RestaurantOrder order = invoice.getOrder();
        List<InvoiceDtos.InvoiceItemResponse> items = order.getItems().stream()
                .map(oi -> new InvoiceDtos.InvoiceItemResponse(oi.getItemName(), oi.getQuantity(),
                        oi.getUnitPrice(), oi.getLineTotal(), oi.isVegetarian()))
                .toList();
        InvoiceDtos.RestaurantInfo restaurant = new InvoiceDtos.RestaurantInfo(
                settings.getRestaurantName(), settings.getAddress(), settings.getPhone(), settings.getEmail(),
                settings.getGstNumber(), settings.getGstPercentage(), settings.getCurrency(),
                settings.getInvoicePrefix(), settings.getLogoUrl(), settings.getFooterNote(), settings.getWebsite());
        Customer customer = order.getCustomer();
        return new InvoiceDtos.InvoiceResponse(
                invoice.getId(),
                invoice.getInvoiceNumber(),
                order.getId(),
                order.getOrderNumber(),
                invoice.getTableNumber(),
                invoice.getCustomerName(),
                customer == null ? null : customer.getPhone(),
                customer == null ? null : customer.getEmail(),
                invoice.getSubtotal(),
                invoice.getDiscountAmount(),
                invoice.getTaxRate(),
                invoice.getTaxAmount(),
                invoice.getTotalAmount(),
                invoice.getStatus(),
                invoice.getIssuedAt(),
                invoice.getPaidAt(),
                payment == null ? null : payment.getMethod(),
                payment == null ? null : payment.getReference(),
                order.getCreatedBy() == null ? null : order.getCreatedBy().getName(),
                items,
                restaurant
        );
    }

    public PaymentDtos.PaymentResponse toPayment(Payment payment) {
        Invoice invoice = payment.getInvoice();
        RestaurantOrder order = invoice.getOrder();
        return new PaymentDtos.PaymentResponse(
                payment.getId(),
                invoice.getId(),
                invoice.getInvoiceNumber(),
                order.getId(),
                order.getOrderNumber(),
                invoice.getTableNumber(),
                invoice.getCustomerName(),
                payment.getAmount(),
                payment.getMethod(),
                payment.getReference(),
                payment.getPaidAt(),
                payment.getRecordedBy() == null ? null : payment.getRecordedBy().getName(),
                payment.getNotes()
        );
    }

    public InventoryDtos.IngredientResponse toIngredient(Ingredient ingredient) {
        BigDecimal stockValue = money(ingredient.getQuantity().multiply(ingredient.getPurchasePrice()));
        return new InventoryDtos.IngredientResponse(
                ingredient.getId(),
                ingredient.getName(),
                ingredient.getUnit(),
                ingredient.getQuantity(),
                ingredient.getMinimumStock(),
                ingredient.getPurchasePrice(),
                ingredient.getSupplier(),
                ingredient.getQuantity().compareTo(ingredient.getMinimumStock()) <= 0,
                stockValue,
                ingredient.getUpdatedAt()
        );
    }

    public InventoryDtos.InventoryTransactionResponse toInventoryTransaction(InventoryTransaction tx) {
        return new InventoryDtos.InventoryTransactionResponse(
                tx.getId(),
                tx.getIngredient().getId(),
                tx.getIngredient().getName(),
                tx.getIngredient().getUnit(),
                tx.getType(),
                tx.getQuantityChange(),
                tx.getBalanceAfter(),
                tx.getNote(),
                tx.getCreatedAt(),
                tx.getCreatedBy() == null ? null : tx.getCreatedBy().getName()
        );
    }

    public SettingsDtos.RestaurantSettingsResponse toSettings(RestaurantSettings settings) {
        return new SettingsDtos.RestaurantSettingsResponse(
                settings.getId(), settings.getRestaurantName(), settings.getAddress(), settings.getPhone(),
                settings.getEmail(), settings.getGstNumber(), settings.getGstPercentage(), settings.getCurrency(),
                settings.getInvoicePrefix(), settings.getLogoUrl(), settings.getFooterNote(), settings.getWebsite());
    }

    public SettingsDtos.PublicSettingsResponse toPublicSettings(RestaurantSettings settings) {
        return new SettingsDtos.PublicSettingsResponse(settings.getRestaurantName(), settings.getAddress(),
                settings.getPhone(), settings.getEmail(), settings.getCurrency(), settings.getGstPercentage(),
                settings.getLogoUrl());
    }

    public static BigDecimal money(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(2, RoundingMode.HALF_UP);
    }
}

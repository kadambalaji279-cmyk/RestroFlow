package com.restroflow.service;

import com.restroflow.dto.CommonDtos;
import com.restroflow.dto.OrderDtos;
import com.restroflow.entity.*;
import com.restroflow.enums.*;
import com.restroflow.exception.ApiException;
import com.restroflow.mapper.DtoMapper;
import com.restroflow.repository.*;
import com.restroflow.security.SecurityUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class OrderService {

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final RestaurantTableRepository tableRepository;
    private final MenuItemRepository menuItemRepository;
    private final CustomerRepository customerRepository;
    private final UserRepository userRepository;
    private final RestaurantOrderRepository orderRepository;
    private final InvoiceRepository invoiceRepository;
    private final RecipeRepository recipeRepository;
    private final IngredientRepository ingredientRepository;
    private final InventoryTransactionRepository inventoryTransactionRepository;
    private final SettingsService settingsService;
    private final BillingCalculator calculator;
    private final DtoMapper mapper;

    @Transactional(readOnly = true)
    public OrderDtos.QuoteResponse quote(OrderDtos.QuoteRequest request) {
        List<CartLine> lines = buildCart(request.items());
        BigDecimal subtotal = lines.stream()
                .map(line -> calculator.lineTotal(line.item().getPrice(), line.quantity()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal taxRate = settingsService.currentTaxRate();
        BillingCalculator.Totals totals = calculator.calculate(subtotal, request.discountAmount(), taxRate);

        List<OrderDtos.QuoteLine> quoteLines = lines.stream()
                .map(line -> new OrderDtos.QuoteLine(line.item().getId(), line.item().getName(),
                        line.item().getPrice(), line.quantity(),
                        calculator.lineTotal(line.item().getPrice(), line.quantity()),
                        line.item().isVegetarian()))
                .toList();
        return new OrderDtos.QuoteResponse(totals.subtotal(), totals.discount(), totals.taxRate(),
                totals.taxAmount(), totals.total(), quoteLines);
    }

    @Transactional
    public OrderDtos.OrderResponse create(OrderDtos.CreateOrderRequest request) {
        RestaurantTable table = tableRepository.findForUpdateById(request.tableId())
                .orElseThrow(() -> ApiException.notFound("Table not found"));

        if (!table.getStatus().equals(TableStatus.AVAILABLE)) {
            throw ApiException.conflict("Table " + table.getNumber() + " is currently "
                    + table.getStatus().name().toLowerCase() + ". Please choose an available table.");
        }
        if (orderRepository.existsByTableIdAndStatusIn(table.getId(), OrderStatus.ACTIVE_STATUSES)) {
            throw ApiException.conflict("Table " + table.getNumber()
                    + " already has an active order. Complete or cancel it first.");
        }

        List<CartLine> lines = buildCart(request.items());
        BigDecimal subtotal = lines.stream()
                .map(line -> calculator.lineTotal(line.item().getPrice(), line.quantity()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal taxRate = settingsService.currentTaxRate();
        BillingCalculator.Totals totals = calculator.calculate(subtotal, request.discountAmount(), taxRate);

        Customer customer = null;
        if (request.customerId() != null) {
            customer = customerRepository.findById(request.customerId())
                    .orElseThrow(() -> ApiException.badRequest("Selected customer does not exist"));
        }
        String customerName = customer != null ? customer.getName()
                : (request.customerName() == null || request.customerName().isBlank()
                ? "Walk-in Customer" : request.customerName().trim());

        User actor = userRepository.findById(SecurityUtils.currentUserId())
                .orElseThrow(() -> ApiException.unauthorized("User account no longer exists"));

        RestaurantOrder order = new RestaurantOrder();
        order.setOrderNumber(nextOrderNumber());
        order.setTable(table);
        order.setCustomer(customer);
        order.setCustomerName(customerName);
        order.setCreatedBy(actor);
        order.setStatus(OrderStatus.CONFIRMED);
        order.setPaymentStatus(PaymentStatus.UNPAID);
        order.setSubtotal(totals.subtotal());
        order.setDiscountAmount(totals.discount());
        order.setTaxRate(totals.taxRate());
        order.setTaxAmount(totals.taxAmount());
        order.setTotalAmount(totals.total());
        order.setNotes(request.notes() == null || request.notes().isBlank() ? null : request.notes().trim());

        for (CartLine line : lines) {
            OrderItem item = new OrderItem();
            item.setMenuItem(line.item());
            item.setItemName(line.item().getName());
            item.setUnitPrice(calculator.money(line.item().getPrice()));
            item.setQuantity(line.quantity());
            item.setLineTotal(calculator.lineTotal(line.item().getPrice(), line.quantity()));
            item.setSpecialInstructions(line.instructions());
            item.setVegetarian(line.item().isVegetarian());
            order.addItem(item);
        }

        deductInventory(lines, order.getOrderNumber(), actor);

        RestaurantOrder saved = orderRepository.save(order);
        table.setStatus(TableStatus.OCCUPIED);
        tableRepository.save(table);

        log.info("Order {} created for table {} by {} (total {})", saved.getOrderNumber(),
                table.getNumber(), actor.getEmail(), saved.getTotalAmount());
        return mapper.toOrder(saved, null);
    }

    @Transactional(readOnly = true)
    public CommonDtos.PageResponse<OrderDtos.OrderSummaryResponse> list(OrderStatus status,
                                                                        PaymentStatus paymentStatus,
                                                                        LocalDate from, LocalDate to,
                                                                        String search, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<RestaurantOrder> orders = orderRepository.search(status, paymentStatus,
                from == null ? null : from.atStartOfDay(),
                to == null ? null : to.atTime(LocalTime.MAX),
                search == null || search.isBlank() ? null : search.trim(),
                pageable);

        List<Long> ids = orders.getContent().stream().map(RestaurantOrder::getId).toList();
        Map<Long, Invoice> invoices = ids.isEmpty() ? Map.of()
                : invoiceRepository.findByOrderIdIn(ids).stream()
                .collect(Collectors.toMap(inv -> inv.getOrder().getId(), Function.identity(), (a, b) -> a));

        return CommonDtos.PageResponse.from(orders.map(order -> mapper.toOrderSummary(order, invoices.get(order.getId()))));
    }

    @Transactional(readOnly = true)
    public OrderDtos.OrderResponse get(Long id) {
        RestaurantOrder order = orderRepository.findByIdWithDetails(id)
                .orElseThrow(() -> ApiException.notFound("Order not found"));
        Invoice invoice = invoiceRepository.findByOrderId(id).orElse(null);
        return mapper.toOrder(order, invoice);
    }

    @Transactional
    public OrderDtos.OrderResponse updateStatus(Long id, OrderStatus newStatus) {
        RestaurantOrder order = orderRepository.findByIdWithDetails(id)
                .orElseThrow(() -> ApiException.notFound("Order not found"));
        OrderStatus current = order.getStatus();
        if (current == newStatus) {
            return mapper.toOrder(order, invoiceRepository.findByOrderId(id).orElse(null));
        }

        boolean allowed = switch (current) {
            case PENDING -> newStatus == OrderStatus.CONFIRMED || newStatus == OrderStatus.CANCELLED;
            case CONFIRMED -> newStatus == OrderStatus.PREPARING || newStatus == OrderStatus.CANCELLED;
            case PREPARING -> newStatus == OrderStatus.READY || newStatus == OrderStatus.CANCELLED;
            case READY -> newStatus == OrderStatus.COMPLETED || newStatus == OrderStatus.CANCELLED;
            default -> false;
        };
        if (!allowed) {
            throw ApiException.conflict("Cannot move order from " + current + " to " + newStatus);
        }

        Invoice invoice = invoiceRepository.findByOrderId(id).orElse(null);
        User actor = userRepository.findById(SecurityUtils.currentUserId())
                .orElseThrow(() -> ApiException.unauthorized("User account no longer exists"));

        if (newStatus == OrderStatus.COMPLETED) {
            if (order.getPaymentStatus() != PaymentStatus.PAID) {
                throw ApiException.badRequest("Record the payment before completing this order");
            }
            order.setCompletedAt(LocalDateTime.now());
            releaseTable(order.getTable());
        }

        if (newStatus == OrderStatus.CANCELLED) {
            if (order.getPaymentStatus() == PaymentStatus.PAID) {
                throw ApiException.conflict("A paid order cannot be cancelled");
            }
            if (invoice != null && invoice.getStatus() == InvoiceStatus.PAID) {
                throw ApiException.conflict("An invoice for this order has already been paid");
            }
            if (invoice != null) {
                invoice.setStatus(InvoiceStatus.CANCELLED);
                invoiceRepository.save(invoice);
            }
            restoreInventory(order, actor);
            releaseTable(order.getTable());
        }

        order.setStatus(newStatus);
        RestaurantOrder saved = orderRepository.save(order);
        log.info("Order {} moved from {} to {} by {}", saved.getOrderNumber(), current, newStatus, actor.getEmail());
        return mapper.toOrder(saved, invoice);
    }

    private List<CartLine> buildCart(List<OrderDtos.OrderItemRequest> requests) {
        if (requests == null || requests.isEmpty()) {
            throw ApiException.badRequest("Add at least one item to the order");
        }
        LinkedHashMap<Long, Integer> quantities = new LinkedHashMap<>();
        Map<Long, String> instructions = new HashMap<>();
        for (OrderDtos.OrderItemRequest request : requests) {
            quantities.merge(request.menuItemId(), request.quantity(), Integer::sum);
            if (request.specialInstructions() != null && !request.specialInstructions().isBlank()) {
                instructions.putIfAbsent(request.menuItemId(), request.specialInstructions().trim());
            }
        }
        quantities.forEach((id, qty) -> {
            if (qty < 1 || qty > 99) {
                throw ApiException.badRequest("Quantity for an item must be between 1 and 99");
            }
        });

        Map<Long, MenuItem> items = menuItemRepository.findAllWithCategoryByIdIn(quantities.keySet()).stream()
                .collect(Collectors.toMap(MenuItem::getId, Function.identity()));
        if (items.size() != quantities.size()) {
            throw ApiException.badRequest("One or more selected menu items no longer exist");
        }

        List<CartLine> lines = new ArrayList<>();
        for (Map.Entry<Long, Integer> entry : quantities.entrySet()) {
            MenuItem item = items.get(entry.getKey());
            if (!item.isAvailable()) {
                throw ApiException.badRequest(item.getName() + " is currently unavailable");
            }
            lines.add(new CartLine(item, entry.getValue(), instructions.get(entry.getKey())));
        }
        return lines;
    }

    private void deductInventory(List<CartLine> lines, String orderNumber, User actor) {
        List<Long> menuItemIds = lines.stream().map(line -> line.item().getId()).toList();
        List<Recipe> recipes = recipeRepository.findByMenuItemIdIn(menuItemIds);
        if (recipes.isEmpty()) {
            return;
        }
        Map<Long, CartLine> lineByItem = lines.stream()
                .collect(Collectors.toMap(line -> line.item().getId(), Function.identity()));

        Map<Long, BigDecimal> required = new HashMap<>();
        for (Recipe recipe : recipes) {
            CartLine line = lineByItem.get(recipe.getMenuItem().getId());
            if (line == null) {
                continue;
            }
            for (RecipeIngredient ri : recipe.getIngredients()) {
                BigDecimal qty = ri.getQuantity().multiply(BigDecimal.valueOf(line.quantity()))
                        .setScale(3, RoundingMode.HALF_UP);
                required.merge(ri.getIngredient().getId(), qty, BigDecimal::add);
            }
        }
        if (required.isEmpty()) {
            return;
        }

        List<Ingredient> locked = ingredientRepository.findAllForUpdateByIdIn(required.keySet());
        Map<Long, Ingredient> byId = locked.stream()
                .collect(Collectors.toMap(Ingredient::getId, Function.identity()));
        if (byId.size() != required.size()) {
            throw ApiException.badRequest("A recipe ingredient no longer exists");
        }

        for (Map.Entry<Long, BigDecimal> entry : required.entrySet()) {
            Ingredient ingredient = byId.get(entry.getKey());
            if (ingredient.getQuantity().compareTo(entry.getValue()) < 0) {
                throw ApiException.badRequest("Insufficient stock for " + ingredient.getName()
                        + ": required " + entry.getValue().stripTrailingZeros().toPlainString() + " "
                        + ingredient.getUnit() + ", available "
                        + ingredient.getQuantity().stripTrailingZeros().toPlainString() + " "
                        + ingredient.getUnit());
            }
        }

        for (Map.Entry<Long, BigDecimal> entry : required.entrySet()) {
            Ingredient ingredient = byId.get(entry.getKey());
            BigDecimal newQuantity = ingredient.getQuantity().subtract(entry.getValue())
                    .setScale(3, RoundingMode.HALF_UP);
            ingredient.setQuantity(newQuantity);
            ingredientRepository.save(ingredient);

            InventoryTransaction tx = new InventoryTransaction();
            tx.setIngredient(ingredient);
            tx.setType(InventoryTransactionType.USAGE);
            tx.setQuantityChange(entry.getValue().negate());
            tx.setBalanceAfter(newQuantity);
            tx.setNote("Order " + orderNumber);
            tx.setCreatedBy(actor);
            inventoryTransactionRepository.save(tx);
        }
    }

    private void restoreInventory(RestaurantOrder order, User actor) {
        List<InventoryTransaction> usages = inventoryTransactionRepository
                .findByTypeAndNote(InventoryTransactionType.USAGE, "Order " + order.getOrderNumber());
        if (usages.isEmpty()) {
            return;
        }
        List<Long> ingredientIds = usages.stream().map(tx -> tx.getIngredient().getId()).toList();
        Map<Long, Ingredient> locked = ingredientRepository.findAllForUpdateByIdIn(ingredientIds).stream()
                .collect(Collectors.toMap(Ingredient::getId, Function.identity()));

        for (InventoryTransaction usage : usages) {
            Ingredient ingredient = locked.get(usage.getIngredient().getId());
            if (ingredient == null) {
                continue;
            }
            BigDecimal restore = usage.getQuantityChange().abs();
            BigDecimal newQuantity = ingredient.getQuantity().add(restore).setScale(3, RoundingMode.HALF_UP);
            ingredient.setQuantity(newQuantity);
            ingredientRepository.save(ingredient);

            InventoryTransaction adjustment = new InventoryTransaction();
            adjustment.setIngredient(ingredient);
            adjustment.setType(InventoryTransactionType.ADJUSTMENT);
            adjustment.setQuantityChange(restore);
            adjustment.setBalanceAfter(newQuantity);
            adjustment.setNote("Order " + order.getOrderNumber() + " cancelled - stock restored");
            adjustment.setCreatedBy(actor);
            inventoryTransactionRepository.save(adjustment);
        }
    }

    private void releaseTable(RestaurantTable table) {
        table.setStatus(TableStatus.AVAILABLE);
        tableRepository.save(table);
    }

    private synchronized String nextOrderNumber() {
        String prefix = "ORD-" + LocalDate.now().format(DATE) + "-";
        LocalDateTime start = LocalDate.now().atStartOfDay();
        long count = orderRepository.countByCreatedAtBetween(start, start.plusDays(1).minusNanos(1));
        for (int attempt = 0; attempt < 1000; attempt++) {
            String candidate = prefix + String.format("%04d", count + 1 + attempt);
            if (!orderRepository.existsByOrderNumber(candidate)) {
                return candidate;
            }
        }
        throw ApiException.conflict("Could not allocate an order number. Please retry.");
    }

    private record CartLine(MenuItem item, int quantity, String instructions) {
    }
}

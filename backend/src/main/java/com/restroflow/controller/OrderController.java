package com.restroflow.controller;

import com.restroflow.dto.CommonDtos;
import com.restroflow.dto.OrderDtos;
import com.restroflow.enums.OrderStatus;
import com.restroflow.enums.PaymentStatus;
import com.restroflow.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@Tag(name = "Orders / POS")
@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService;

    @Operation(summary = "Calculate a live order quote (subtotal, discount, GST, total) without saving")
    @PostMapping("/quote")
    public ResponseEntity<OrderDtos.QuoteResponse> quote(@Valid @RequestBody OrderDtos.QuoteRequest request) {
        return ResponseEntity.ok(orderService.quote(request));
    }

    @Operation(summary = "Create an order for an available table, deduct recipe stock and occupy the table")
    @PostMapping
    public ResponseEntity<OrderDtos.OrderResponse> create(@Valid @RequestBody OrderDtos.CreateOrderRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(orderService.create(request));
    }

    @Operation(summary = "List orders with filters and pagination")
    @GetMapping
    public ResponseEntity<CommonDtos.PageResponse<OrderDtos.OrderSummaryResponse>> list(
            @RequestParam(required = false) OrderStatus status,
            @RequestParam(required = false) PaymentStatus paymentStatus,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(orderService.list(status, paymentStatus, from, to, search, page, size));
    }

    @Operation(summary = "Get full order details")
    @GetMapping("/{id}")
    public ResponseEntity<OrderDtos.OrderResponse> get(@PathVariable Long id) {
        return ResponseEntity.ok(orderService.get(id));
    }

    @Operation(summary = "Move an order through its workflow or cancel it")
    @PatchMapping("/{id}/status")
    public ResponseEntity<OrderDtos.OrderResponse> updateStatus(@PathVariable Long id,
                                                                @Valid @RequestBody OrderDtos.UpdateOrderStatusRequest request) {
        return ResponseEntity.ok(orderService.updateStatus(id, request.status()));
    }
}

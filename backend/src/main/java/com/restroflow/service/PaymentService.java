package com.restroflow.service;

import com.restroflow.dto.CommonDtos;
import com.restroflow.dto.InvoiceDtos;
import com.restroflow.dto.PaymentDtos;
import com.restroflow.entity.*;
import com.restroflow.enums.*;
import com.restroflow.exception.ApiException;
import com.restroflow.mapper.DtoMapper;
import com.restroflow.repository.InvoiceRepository;
import com.restroflow.repository.PaymentRepository;
import com.restroflow.repository.RestaurantOrderRepository;
import com.restroflow.repository.RestaurantTableRepository;
import com.restroflow.repository.UserRepository;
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
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentService {

    private static final DateTimeFormatter REF_TIME = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss");

    private final InvoiceRepository invoiceRepository;
    private final PaymentRepository paymentRepository;
    private final RestaurantOrderRepository orderRepository;
    private final RestaurantTableRepository tableRepository;
    private final UserRepository userRepository;
    private final DtoMapper mapper;

    @Transactional
    public PaymentDtos.PaymentResponse recordPayment(Long invoiceId, InvoiceDtos.RecordPaymentRequest request) {
        Invoice invoice = invoiceRepository.findForUpdateById(invoiceId)
                .orElseThrow(() -> ApiException.notFound("Invoice not found"));

        if (invoice.getStatus() == InvoiceStatus.PAID
                || paymentRepository.existsByInvoiceId(invoiceId)) {
            throw ApiException.conflict("This invoice has already been paid. Duplicate payments are not allowed.");
        }
        if (invoice.getStatus() == InvoiceStatus.CANCELLED) {
            throw ApiException.conflict("A cancelled invoice cannot be paid");
        }

        RestaurantOrder order = orderRepository.findByIdWithDetails(invoice.getOrder().getId())
                .orElseThrow(() -> ApiException.notFound("Order not found"));
        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw ApiException.conflict("The order for this invoice was cancelled");
        }

        User actor = userRepository.findById(SecurityUtils.currentUserId())
                .orElseThrow(() -> ApiException.unauthorized("User account no longer exists"));

        LocalDateTime now = LocalDateTime.now();
        String reference = request.reference() == null || request.reference().isBlank()
                ? generateReference(request.method(), now)
                : request.reference().trim().toUpperCase();

        Payment payment = new Payment();
        payment.setInvoice(invoice);
        payment.setAmount(invoice.getTotalAmount());
        payment.setMethod(request.method());
        payment.setReference(reference);
        payment.setPaidAt(now);
        payment.setRecordedBy(actor);
        payment.setNotes(request.notes() == null || request.notes().isBlank() ? null : request.notes().trim());
        Payment saved = paymentRepository.save(payment);

        invoice.setStatus(InvoiceStatus.PAID);
        invoice.setPaidAt(now);
        invoice.setOrder(order);
        invoiceRepository.save(invoice);

        order.setPaymentStatus(PaymentStatus.PAID);
        order.setStatus(OrderStatus.COMPLETED);
        order.setCompletedAt(now);
        orderRepository.save(order);

        RestaurantTable table = order.getTable();
        table.setStatus(TableStatus.AVAILABLE);
        tableRepository.save(table);

        log.info("Payment {} recorded for invoice {} ({}) by {}", saved.getId(),
                invoice.getInvoiceNumber(), request.method(), actor.getEmail());

        // order and table are already initialised in this transaction; avoid proxy access in the mapper
        Invoice mappedInvoice = saved.getInvoice();
        mappedInvoice.setOrder(order);
        return mapper.toPayment(saved);
    }

    @Transactional(readOnly = true)
    public CommonDtos.PageResponse<PaymentDtos.PaymentResponse> list(PaymentMethod method,
                                                                     LocalDate from, LocalDate to,
                                                                     String search, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "paidAt"));
        Page<Payment> payments = paymentRepository.search(method,
                from == null ? null : from.atStartOfDay(),
                to == null ? null : to.atTime(LocalTime.MAX),
                search == null || search.isBlank() ? null : search.trim(), pageable);
        return CommonDtos.PageResponse.from(payments.map(mapper::toPayment));
    }

    @Transactional(readOnly = true)
    public PaymentDtos.PaymentSummary summary(LocalDate from, LocalDate to) {
        if (from != null && to != null && from.isAfter(to)) {
            throw ApiException.badRequest("The start date must be on or before the end date");
        }
        // No dates = entire history (matches the unfiltered payments list).
        LocalDateTime start = from == null ? LocalDateTime.of(1970, 1, 1, 0, 0) : from.atStartOfDay();
        LocalDateTime end = to == null ? LocalDateTime.of(9999, 12, 31, 23, 59, 59) : to.atTime(LocalTime.MAX);
        List<Object[]> rows = paymentRepository.statsByMethod(start, end);

        Map<PaymentMethod, Object[]> byMethod = new java.util.EnumMap<>(PaymentMethod.class);
        rows.forEach(row -> byMethod.put((PaymentMethod) row[0], row));

        BigDecimal total = BigDecimal.ZERO;
        List<PaymentDtos.MethodTotal> totals = new ArrayList<>();
        for (PaymentMethod method : PaymentMethod.values()) {
            Object[] row = byMethod.get(method);
            long count = row == null ? 0 : ((Number) row[1]).longValue();
            BigDecimal amount = row == null ? BigDecimal.ZERO : (BigDecimal) row[2];
            total = total.add(amount);
            totals.add(new PaymentDtos.MethodTotal(method, count, amount.setScale(2, java.math.RoundingMode.HALF_UP)));
        }
        long count = totals.stream().mapToLong(PaymentDtos.MethodTotal::count).sum();
        return new PaymentDtos.PaymentSummary(total.setScale(2, java.math.RoundingMode.HALF_UP), count, totals);
    }

    private String generateReference(PaymentMethod method, LocalDateTime now) {
        String prefix = switch (method) {
            case CASH -> "CASH";
            case UPI -> "UPI";
            case CREDIT_CARD -> "CC";
            case DEBIT_CARD -> "DC";
        };
        return prefix + "-" + now.format(REF_TIME);
    }
}

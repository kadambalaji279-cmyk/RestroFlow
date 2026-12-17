package com.restroflow.service;

import com.restroflow.dto.CommonDtos;
import com.restroflow.dto.InvoiceDtos;
import com.restroflow.entity.*;
import com.restroflow.enums.InvoiceStatus;
import com.restroflow.enums.OrderStatus;
import com.restroflow.exception.ApiException;
import com.restroflow.mapper.DtoMapper;
import com.restroflow.repository.InvoiceRepository;
import com.restroflow.repository.PaymentRepository;
import com.restroflow.repository.RestaurantOrderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class InvoiceService {

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final InvoiceRepository invoiceRepository;
    private final RestaurantOrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final SettingsService settingsService;
    private final PdfService pdfService;
    private final DtoMapper mapper;

    @Transactional
    public InvoiceDtos.InvoiceResponse generate(Long orderId) {
        RestaurantOrder order = orderRepository.findByIdWithDetails(orderId)
                .orElseThrow(() -> ApiException.notFound("Order not found"));
        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw ApiException.conflict("A cancelled order cannot be invoiced");
        }

        Invoice invoice = invoiceRepository.findByOrderId(orderId).orElse(null);
        if (invoice != null) {
            Payment payment = paymentRepository.findByInvoiceId(invoice.getId()).orElse(null);
            return mapper.toInvoice(invoice, payment, settingsService.getSettings());
        }

        RestaurantSettings settings = settingsService.getSettings();
        invoice = new Invoice();
        invoice.setInvoiceNumber(nextInvoiceNumber(settings.getInvoicePrefix()));
        invoice.setOrder(order);
        invoice.setCustomerName(order.getCustomerName() == null ? "Walk-in Customer" : order.getCustomerName());
        invoice.setTableNumber(order.getTable().getNumber());
        invoice.setSubtotal(order.getSubtotal());
        invoice.setDiscountAmount(order.getDiscountAmount());
        invoice.setTaxRate(order.getTaxRate());
        invoice.setTaxAmount(order.getTaxAmount());
        invoice.setTotalAmount(order.getTotalAmount());
        invoice.setStatus(InvoiceStatus.UNPAID);
        invoice.setIssuedAt(LocalDateTime.now());

        Invoice saved = invoiceRepository.save(invoice);
        log.info("Invoice {} generated for order {}", saved.getInvoiceNumber(), order.getOrderNumber());
        return mapper.toInvoice(saved, null, settings);
    }

    @Transactional(readOnly = true)
    public CommonDtos.PageResponse<InvoiceDtos.InvoiceSummaryResponse> list(InvoiceStatus status,
                                                                            LocalDate from, LocalDate to,
                                                                            String search, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "issuedAt"));
        Page<Invoice> invoices = invoiceRepository.search(status,
                from == null ? null : from.atStartOfDay(),
                to == null ? null : to.atTime(LocalTime.MAX),
                search == null || search.isBlank() ? null : search.trim(), pageable);

        List<Long> invoiceIds = invoices.getContent().stream().map(Invoice::getId).toList();
        Map<Long, Payment> payments = invoiceIds.isEmpty() ? Map.of()
                : paymentRepository.findByInvoiceIdIn(invoiceIds).stream()
                .collect(Collectors.toMap(p -> p.getInvoice().getId(), Function.identity(), (a, b) -> a));

        return CommonDtos.PageResponse.from(invoices.map(i -> mapper.toInvoiceSummary(i, payments.get(i.getId()))));
    }

    @Transactional(readOnly = true)
    public InvoiceDtos.InvoiceResponse get(Long id) {
        Invoice invoice = invoiceRepository.findWithOrderById(id)
                .orElseThrow(() -> ApiException.notFound("Invoice not found"));
        Payment payment = paymentRepository.findByInvoiceId(id).orElse(null);
        return mapper.toInvoice(invoice, payment, settingsService.getSettings());
    }

    @Transactional(readOnly = true)
    public byte[] generatePdf(Long id) {
        Invoice invoice = invoiceRepository.findWithOrderById(id)
                .orElseThrow(() -> ApiException.notFound("Invoice not found"));
        RestaurantOrder order = invoice.getOrder();
        Payment payment = paymentRepository.findByInvoiceId(id).orElse(null);
        RestaurantSettings settings = settingsService.getSettings();
        // touch items inside the transaction so they are available to the renderer
        order.getItems().size();
        return pdfService.render(invoice, payment, settings);
    }

    private synchronized String nextInvoiceNumber(String prefix) {
        String base = prefix + "-" + LocalDate.now().format(DATE) + "-";
        LocalDateTime start = LocalDate.now().atStartOfDay();
        long count = invoiceRepository.countByIssuedAtBetween(start, start.plusDays(1).minusNanos(1));
        for (int attempt = 0; attempt < 2000; attempt++) {
            String candidate = base + String.format("%04d", count + 1 + attempt);
            if (!invoiceRepository.existsByInvoiceNumber(candidate)) {
                return candidate;
            }
        }
        throw ApiException.conflict("Could not allocate an invoice number. Please retry.");
    }
}

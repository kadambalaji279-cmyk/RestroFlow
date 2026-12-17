package com.restroflow.controller;

import com.restroflow.dto.CommonDtos;
import com.restroflow.dto.InvoiceDtos;
import com.restroflow.dto.PaymentDtos;
import com.restroflow.enums.InvoiceStatus;
import com.restroflow.service.InvoiceService;
import com.restroflow.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@Tag(name = "Billing & Invoices")
@RestController
@RequestMapping("/api/invoices")
@RequiredArgsConstructor
public class InvoiceController {

    private final InvoiceService invoiceService;
    private final PaymentService paymentService;

    @Operation(summary = "Generate an invoice for an order (idempotent – returns the existing invoice if present)")
    @PostMapping
    public ResponseEntity<InvoiceDtos.InvoiceResponse> generate(@Valid @RequestBody InvoiceDtos.CreateInvoiceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(invoiceService.generate(request.orderId()));
    }

    @Operation(summary = "List invoices with filters and pagination")
    @GetMapping
    public ResponseEntity<CommonDtos.PageResponse<InvoiceDtos.InvoiceSummaryResponse>> list(
            @RequestParam(required = false) InvoiceStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(invoiceService.list(status, from, to, search, page, size));
    }

    @Operation(summary = "Get a full invoice for preview")
    @GetMapping("/{id}")
    public ResponseEntity<InvoiceDtos.InvoiceResponse> get(@PathVariable Long id) {
        return ResponseEntity.ok(invoiceService.get(id));
    }

    @Operation(summary = "Download the invoice as a PDF")
    @GetMapping("/{id}/pdf")
    public ResponseEntity<byte[]> downloadPdf(@PathVariable Long id) {
        InvoiceDtos.InvoiceResponse invoice = invoiceService.get(id);
        byte[] pdf = invoiceService.generatePdf(id);
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(invoice.invoiceNumber() + ".pdf")
                .build();
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .contentLength(pdf.length)
                .body(pdf);
    }

    @Operation(summary = "Record the payment for an unpaid invoice (completes the order and frees the table)")
    @PostMapping("/{id}/payment")
    public ResponseEntity<PaymentDtos.PaymentResponse> recordPayment(@PathVariable Long id,
                                                                      @Valid @RequestBody InvoiceDtos.RecordPaymentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(paymentService.recordPayment(id, request));
    }
}

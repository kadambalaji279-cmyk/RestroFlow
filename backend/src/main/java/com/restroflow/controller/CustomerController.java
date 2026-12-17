package com.restroflow.controller;

import com.restroflow.dto.CustomerDtos;
import com.restroflow.service.CustomerService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Customers")
@RestController
@RequestMapping("/api/customers")
@RequiredArgsConstructor
public class CustomerController {

    private final CustomerService customerService;

    @Operation(summary = "List customers with order count and lifetime spend")
    @GetMapping
    public ResponseEntity<List<CustomerDtos.CustomerResponse>> list(@RequestParam(required = false) String search) {
        return ResponseEntity.ok(customerService.list(search));
    }

    @Operation(summary = "Get a customer profile with order history")
    @GetMapping("/{id}")
    public ResponseEntity<CustomerDtos.CustomerDetailResponse> get(@PathVariable Long id) {
        return ResponseEntity.ok(customerService.get(id));
    }

    @Operation(summary = "Add a customer")
    @PostMapping
    public ResponseEntity<CustomerDtos.CustomerResponse> create(@Valid @RequestBody CustomerDtos.CustomerRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(customerService.create(request));
    }

    @Operation(summary = "Update a customer (admin)")
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<CustomerDtos.CustomerResponse> update(@PathVariable Long id,
                                                                @Valid @RequestBody CustomerDtos.CustomerRequest request) {
        return ResponseEntity.ok(customerService.update(id, request));
    }

    @Operation(summary = "Delete a customer without order history (admin)")
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        customerService.delete(id);
        return ResponseEntity.noContent().build();
    }
}

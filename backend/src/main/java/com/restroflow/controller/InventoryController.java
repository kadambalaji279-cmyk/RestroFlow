package com.restroflow.controller;

import com.restroflow.dto.CommonDtos;
import com.restroflow.dto.InventoryDtos;
import com.restroflow.service.InventoryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Inventory")
@RestController
@RequestMapping("/api/inventory")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class InventoryController {

    private final InventoryService inventoryService;

    @Operation(summary = "List ingredients (search and low-stock filters)")
    @GetMapping("/ingredients")
    public ResponseEntity<List<InventoryDtos.IngredientResponse>> list(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Boolean lowStock) {
        return ResponseEntity.ok(inventoryService.list(search, lowStock));
    }

    @Operation(summary = "Add an ingredient")
    @PostMapping("/ingredients")
    public ResponseEntity<InventoryDtos.IngredientResponse> create(@Valid @RequestBody InventoryDtos.IngredientRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(inventoryService.create(request));
    }

    @Operation(summary = "Update an ingredient")
    @PutMapping("/ingredients/{id}")
    public ResponseEntity<InventoryDtos.IngredientResponse> update(@PathVariable Long id,
                                                                    @Valid @RequestBody InventoryDtos.IngredientRequest request) {
        return ResponseEntity.ok(inventoryService.update(id, request));
    }

    @Operation(summary = "Delete an ingredient not used in recipes")
    @DeleteMapping("/ingredients/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        inventoryService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Record a purchase, wastage or manual adjustment (prevents negative stock)")
    @PostMapping("/ingredients/{id}/adjust")
    public ResponseEntity<InventoryDtos.IngredientResponse> adjust(@PathVariable Long id,
                                                                    @Valid @RequestBody InventoryDtos.AdjustStockRequest request) {
        return ResponseEntity.ok(inventoryService.adjustStock(id, request));
    }

    @Operation(summary = "Stock movement history for one ingredient")
    @GetMapping("/ingredients/{id}/transactions")
    public ResponseEntity<CommonDtos.PageResponse<InventoryDtos.InventoryTransactionResponse>> ingredientTransactions(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(inventoryService.transactions(id, page, size));
    }

    @Operation(summary = "All stock movements, newest first")
    @GetMapping("/transactions")
    public ResponseEntity<CommonDtos.PageResponse<InventoryDtos.InventoryTransactionResponse>> transactions(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(inventoryService.transactions(null, page, size));
    }
}

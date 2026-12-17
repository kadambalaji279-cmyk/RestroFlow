package com.restroflow.controller;

import com.restroflow.dto.TableDtos;
import com.restroflow.enums.TableStatus;
import com.restroflow.service.TableService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Tables")
@RestController
@RequestMapping("/api/tables")
@RequiredArgsConstructor
public class TableController {

    private final TableService tableService;

    @Operation(summary = "List all restaurant tables, optionally filtered by status")
    @GetMapping
    public ResponseEntity<List<TableDtos.TableResponse>> list(@RequestParam(required = false) TableStatus status) {
        return ResponseEntity.ok(tableService.list(status));
    }

    @Operation(summary = "Create a table (admin)")
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<TableDtos.TableResponse> create(@Valid @RequestBody TableDtos.TableRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(tableService.create(request));
    }

    @Operation(summary = "Update table details (admin)")
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<TableDtos.TableResponse> update(@PathVariable Long id,
                                                         @Valid @RequestBody TableDtos.TableRequest request) {
        return ResponseEntity.ok(tableService.update(id, request));
    }

    @Operation(summary = "Update table status (admin or staff)")
    @PatchMapping("/{id}/status")
    public ResponseEntity<TableDtos.TableResponse> updateStatus(@PathVariable Long id,
                                                               @Valid @RequestBody TableDtos.UpdateTableStatusRequest request) {
        return ResponseEntity.ok(tableService.updateStatus(id, request.status()));
    }

    @Operation(summary = "Delete a table that has no order history (admin)")
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        tableService.delete(id);
        return ResponseEntity.noContent().build();
    }
}

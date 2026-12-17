package com.restroflow.controller;

import com.restroflow.dto.MenuDtos;
import com.restroflow.service.MenuService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Menu Categories")
@RestController
@RequestMapping("/api/categories")
@RequiredArgsConstructor
public class CategoryController {

    private final MenuService menuService;

    @Operation(summary = "List menu categories with item counts")
    @GetMapping
    public ResponseEntity<List<MenuDtos.CategoryResponse>> list() {
        return ResponseEntity.ok(menuService.listCategories());
    }

    @Operation(summary = "Create a category (admin)")
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MenuDtos.CategoryResponse> create(@Valid @RequestBody MenuDtos.CategoryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(menuService.createCategory(request));
    }

    @Operation(summary = "Update a category (admin)")
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MenuDtos.CategoryResponse> update(@PathVariable Long id,
                                                            @Valid @RequestBody MenuDtos.CategoryRequest request) {
        return ResponseEntity.ok(menuService.updateCategory(id, request));
    }

    @Operation(summary = "Delete an empty category (admin)")
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        menuService.deleteCategory(id);
        return ResponseEntity.noContent().build();
    }
}

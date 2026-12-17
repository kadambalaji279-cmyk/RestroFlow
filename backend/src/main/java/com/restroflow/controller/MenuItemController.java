package com.restroflow.controller;

import com.restroflow.dto.MenuDtos;
import com.restroflow.service.MenuService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@Tag(name = "Menu Items")
@RestController
@RequestMapping("/api/menu-items")
@RequiredArgsConstructor
public class MenuItemController {

    private final MenuService menuService;

    @Operation(summary = "List / search menu items with optional category and availability filters")
    @GetMapping
    public ResponseEntity<List<MenuDtos.MenuItemResponse>> list(
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Boolean available) {
        return ResponseEntity.ok(menuService.listMenuItems(categoryId, search, available));
    }

    @Operation(summary = "Get a single menu item")
    @GetMapping("/{id}")
    public ResponseEntity<MenuDtos.MenuItemResponse> get(@PathVariable Long id) {
        return ResponseEntity.ok(menuService.getMenuItem(id));
    }

    @Operation(summary = "Create a menu item (admin)")
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MenuDtos.MenuItemResponse> create(@Valid @RequestBody MenuDtos.MenuItemRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(menuService.createMenuItem(request));
    }

    @Operation(summary = "Update a menu item (admin)")
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MenuDtos.MenuItemResponse> update(@PathVariable Long id,
                                                            @Valid @RequestBody MenuDtos.MenuItemRequest request) {
        return ResponseEntity.ok(menuService.updateMenuItem(id, request));
    }

    @Operation(summary = "Delete a menu item that has never been ordered (admin)")
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        menuService.deleteMenuItem(id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Upload a food image (admin)")
    @PostMapping(value = "/upload-image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MenuDtos.UploadResponse> uploadImage(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED).body(new MenuDtos.UploadResponse(menuService.uploadImage(file)));
    }

    @Operation(summary = "Get the recipe (ingredient usage) configured for a menu item")
    @GetMapping("/{id}/recipe")
    public ResponseEntity<MenuDtos.RecipeResponse> getRecipe(@PathVariable Long id) {
        return ResponseEntity.ok(menuService.getRecipe(id));
    }

    @Operation(summary = "Create, replace or clear a menu item's recipe (admin)")
    @PutMapping("/{id}/recipe")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<MenuDtos.RecipeResponse> saveRecipe(@PathVariable Long id,
                                                              @Valid @RequestBody MenuDtos.SaveRecipeRequest request) {
        return ResponseEntity.ok(menuService.saveRecipe(id, request));
    }
}

package com.restroflow.service;

import com.restroflow.dto.CommonDtos;
import com.restroflow.dto.InventoryDtos;
import com.restroflow.entity.Ingredient;
import com.restroflow.entity.InventoryTransaction;
import com.restroflow.entity.User;
import com.restroflow.enums.InventoryTransactionType;
import com.restroflow.exception.ApiException;
import com.restroflow.mapper.DtoMapper;
import com.restroflow.repository.*;
import com.restroflow.security.SecurityUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Locale;

@Slf4j
@Service
@RequiredArgsConstructor
public class InventoryService {

    private final IngredientRepository ingredientRepository;
    private final InventoryTransactionRepository transactionRepository;
    private final RecipeIngredientRepository recipeIngredientRepository;
    private final UserRepository userRepository;
    private final DtoMapper mapper;

    @Transactional(readOnly = true)
    public List<InventoryDtos.IngredientResponse> list(String search, Boolean lowStock) {
        String query = search == null || search.isBlank() ? null : search.trim().toLowerCase(Locale.ROOT);
        return ingredientRepository.findAllByOrderByNameAsc().stream()
                .filter(i -> query == null
                        || i.getName().toLowerCase(Locale.ROOT).contains(query)
                        || (i.getSupplier() != null && i.getSupplier().toLowerCase(Locale.ROOT).contains(query)))
                .filter(i -> {
                    if (lowStock == null) {
                        return true;
                    }
                    boolean low = i.getQuantity().compareTo(i.getMinimumStock()) <= 0;
                    return lowStock == low;
                })
                .map(mapper::toIngredient)
                .toList();
    }

    @Transactional(readOnly = true)
    public CommonDtos.PageResponse<InventoryDtos.InventoryTransactionResponse> transactions(Long ingredientId,
                                                                                            int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        Page<InventoryTransaction> transactions = ingredientId == null
                ? transactionRepository.findAllByOrderByCreatedAtDesc(pageable)
                : transactionRepository.findByIngredientIdOrderByCreatedAtDesc(ingredientId, pageable);
        return CommonDtos.PageResponse.from(transactions.map(mapper::toInventoryTransaction));
    }

    @Transactional
    public InventoryDtos.IngredientResponse create(InventoryDtos.IngredientRequest request) {
        String name = request.name().trim();
        if (ingredientRepository.existsByNameIgnoreCase(name)) {
            throw ApiException.conflict("An ingredient named '" + name + "' already exists");
        }
        Ingredient ingredient = new Ingredient();
        ingredient.setName(name);
        ingredient.setUnit(request.unit().trim().toLowerCase(Locale.ROOT));
        ingredient.setQuantity(scale(request.quantity()));
        ingredient.setMinimumStock(scale(request.minimumStock()));
        ingredient.setPurchasePrice(money(request.purchasePrice()));
        ingredient.setSupplier(trimToNull(request.supplier()));
        Ingredient saved = ingredientRepository.save(ingredient);

        if (saved.getQuantity().compareTo(BigDecimal.ZERO) > 0) {
            recordTransaction(saved, InventoryTransactionType.PURCHASE, saved.getQuantity(),
                    "Opening stock", currentUser());
        }
        return mapper.toIngredient(saved);
    }

    @Transactional
    public InventoryDtos.IngredientResponse update(Long id, InventoryDtos.IngredientRequest request) {
        Ingredient ingredient = ingredientRepository.findForUpdateById(id)
                .orElseThrow(() -> ApiException.notFound("Ingredient not found"));
        String name = request.name().trim();
        if (ingredientRepository.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw ApiException.conflict("An ingredient named '" + name + "' already exists");
        }
        BigDecimal previousQuantity = ingredient.getQuantity();
        BigDecimal newQuantity = scale(request.quantity());

        ingredient.setName(name);
        ingredient.setUnit(request.unit().trim().toLowerCase(Locale.ROOT));
        ingredient.setMinimumStock(scale(request.minimumStock()));
        ingredient.setPurchasePrice(money(request.purchasePrice()));
        ingredient.setSupplier(trimToNull(request.supplier()));
        ingredient.setQuantity(newQuantity);
        Ingredient saved = ingredientRepository.save(ingredient);

        BigDecimal delta = newQuantity.subtract(previousQuantity);
        if (delta.compareTo(BigDecimal.ZERO) != 0) {
            recordTransaction(saved, InventoryTransactionType.ADJUSTMENT, delta,
                    "Stock updated while editing ingredient", currentUser());
        }
        return mapper.toIngredient(saved);
    }

    @Transactional
    public void delete(Long id) {
        Ingredient ingredient = ingredientRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Ingredient not found"));
        if (recipeIngredientRepository.existsByIngredientId(id)) {
            throw ApiException.conflict("This ingredient is used in a menu recipe. Remove it from the recipe first.");
        }
        transactionRepository.deleteByIngredientId(id);
        ingredientRepository.delete(ingredient);
        log.info("Ingredient '{}' deleted", ingredient.getName());
    }

    @Transactional
    public InventoryDtos.IngredientResponse adjustStock(Long id, InventoryDtos.AdjustStockRequest request) {
        if (request.type() == InventoryTransactionType.USAGE) {
            throw ApiException.badRequest("Usage is recorded automatically when orders are placed. Choose Purchase, Wastage or Adjustment.");
        }
        BigDecimal change = scale(request.quantityChange());
        if (change.compareTo(BigDecimal.ZERO) == 0) {
            throw ApiException.badRequest("Quantity change cannot be zero");
        }
        if (request.type() == InventoryTransactionType.PURCHASE && change.compareTo(BigDecimal.ZERO) < 0) {
            throw ApiException.badRequest("Purchase stock movements must use a positive quantity");
        }
        if (request.type() == InventoryTransactionType.WASTAGE && change.compareTo(BigDecimal.ZERO) > 0) {
            throw ApiException.badRequest("Wastage stock movements must use a negative quantity");
        }

        Ingredient ingredient = ingredientRepository.findForUpdateById(id)
                .orElseThrow(() -> ApiException.notFound("Ingredient not found"));
        BigDecimal newQuantity = ingredient.getQuantity().add(change).setScale(3, RoundingMode.HALF_UP);
        if (newQuantity.compareTo(BigDecimal.ZERO) < 0) {
            throw ApiException.badRequest("Insufficient stock. Only " + ingredient.getQuantity().toPlainString()
                    + " " + ingredient.getUnit() + " of " + ingredient.getName() + " is available, so stock cannot go negative.");
        }

        ingredient.setQuantity(newQuantity);
        Ingredient saved = ingredientRepository.save(ingredient);
        String note = request.note() == null || request.note().isBlank()
                ? defaultNote(request.type()) : request.note().trim();
        recordTransaction(saved, request.type(), change, note, currentUser());
        log.info("Stock adjusted for {}: {} {} ({})", saved.getName(), change.toPlainString(), saved.getUnit(),
                request.type());
        return mapper.toIngredient(saved);
    }

    private void recordTransaction(Ingredient ingredient, InventoryTransactionType type, BigDecimal change,
                                   String note, User actor) {
        InventoryTransaction tx = new InventoryTransaction();
        tx.setIngredient(ingredient);
        tx.setType(type);
        tx.setQuantityChange(change.setScale(3, RoundingMode.HALF_UP));
        tx.setBalanceAfter(ingredient.getQuantity());
        tx.setNote(note);
        tx.setCreatedBy(actor);
        transactionRepository.save(tx);
    }

    private User currentUser() {
        return userRepository.findById(SecurityUtils.currentUserId())
                .orElseThrow(() -> ApiException.unauthorized("User account no longer exists"));
    }

    private BigDecimal scale(BigDecimal value) {
        return value.setScale(3, RoundingMode.HALF_UP);
    }

    private BigDecimal money(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private String defaultNote(InventoryTransactionType type) {
        return switch (type) {
            case PURCHASE -> "Stock purchased";
            case WASTAGE -> "Stock wasted";
            case ADJUSTMENT -> "Manual stock adjustment";
            case USAGE -> "Stock used";
        };
    }
}

package com.restroflow.service;

import com.restroflow.dto.MenuDtos;
import com.restroflow.entity.Category;
import com.restroflow.entity.Ingredient;
import com.restroflow.entity.MenuItem;
import com.restroflow.entity.Recipe;
import com.restroflow.entity.RecipeIngredient;
import com.restroflow.exception.ApiException;
import com.restroflow.mapper.DtoMapper;
import com.restroflow.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class MenuService {

    private final CategoryRepository categoryRepository;
    private final MenuItemRepository menuItemRepository;
    private final RecipeRepository recipeRepository;
    private final RecipeIngredientRepository recipeIngredientRepository;
    private final IngredientRepository ingredientRepository;
    private final OrderItemRepository orderItemRepository;
    private final FileStorageService fileStorageService;
    private final DtoMapper mapper;

    @Transactional(readOnly = true)
    public List<MenuDtos.CategoryResponse> listCategories() {
        return categoryRepository.findAllByOrderBySortOrderAscNameAsc().stream()
                .map(c -> mapper.toCategory(c, menuItemRepository.countByCategoryId(c.getId())))
                .toList();
    }

    @Transactional
    public MenuDtos.CategoryResponse createCategory(MenuDtos.CategoryRequest request) {
        String name = request.name().trim();
        if (categoryRepository.existsByNameIgnoreCase(name)) {
            throw ApiException.conflict("A category with this name already exists");
        }
        Category category = new Category();
        applyCategory(category, request, name);
        return mapper.toCategory(categoryRepository.save(category), 0);
    }

    @Transactional
    public MenuDtos.CategoryResponse updateCategory(Long id, MenuDtos.CategoryRequest request) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Category not found"));
        String name = request.name().trim();
        if (categoryRepository.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw ApiException.conflict("A category with this name already exists");
        }
        applyCategory(category, request, name);
        return mapper.toCategory(categoryRepository.save(category),
                menuItemRepository.countByCategoryId(id));
    }

    @Transactional
    public void deleteCategory(Long id) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Category not found"));
        long items = menuItemRepository.countByCategoryId(id);
        if (items > 0) {
            throw ApiException.conflict("Move or delete the " + items + " menu item(s) in this category first");
        }
        categoryRepository.delete(category);
    }

    @Transactional(readOnly = true)
    public List<MenuDtos.MenuItemResponse> listMenuItems(Long categoryId, String search, Boolean available) {
        String cleanSearch = search == null || search.isBlank() ? null : search.trim();
        return menuItemRepository.search(categoryId, available, cleanSearch).stream()
                .map(item -> mapper.toMenuItem(item, recipeRepository.existsByMenuItemId(item.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public MenuDtos.MenuItemResponse getMenuItem(Long id) {
        MenuItem item = menuItemRepository.findWithCategoryById(id)
                .orElseThrow(() -> ApiException.notFound("Menu item not found"));
        return mapper.toMenuItem(item, recipeRepository.existsByMenuItemId(id));
    }

    @Transactional
    public MenuDtos.MenuItemResponse createMenuItem(MenuDtos.MenuItemRequest request) {
        String name = request.name().trim();
        if (menuItemRepository.existsByNameIgnoreCase(name)) {
            throw ApiException.conflict("A menu item with this name already exists");
        }
        MenuItem item = new MenuItem();
        applyMenuItem(item, request, name);
        MenuItem saved = menuItemRepository.save(item);
        return mapper.toMenuItem(saved, false);
    }

    @Transactional
    public MenuDtos.MenuItemResponse updateMenuItem(Long id, MenuDtos.MenuItemRequest request) {
        MenuItem item = menuItemRepository.findWithCategoryById(id)
                .orElseThrow(() -> ApiException.notFound("Menu item not found"));
        String name = request.name().trim();
        if (menuItemRepository.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw ApiException.conflict("A menu item with this name already exists");
        }
        applyMenuItem(item, request, name);
        MenuItem saved = menuItemRepository.save(item);
        return mapper.toMenuItem(saved, recipeRepository.existsByMenuItemId(id));
    }

    @Transactional
    public void deleteMenuItem(Long id) {
        MenuItem item = menuItemRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Menu item not found"));
        if (orderItemRepository.existsByMenuItemId(id)) {
            throw ApiException.conflict("This item appears in past orders and cannot be deleted. Mark it unavailable instead.");
        }
        recipeRepository.findByMenuItemId(id).ifPresent(recipeRepository::delete);
        menuItemRepository.delete(item);
    }

    public String uploadImage(MultipartFile file) {
        return fileStorageService.storeImage(file, "menu");
    }

    @Transactional(readOnly = true)
    public MenuDtos.RecipeResponse getRecipe(Long menuItemId) {
        MenuItem item = menuItemRepository.findWithCategoryById(menuItemId)
                .orElseThrow(() -> ApiException.notFound("Menu item not found"));
        return recipeRepository.findByMenuItemId(menuItemId)
                .map(mapper::toRecipe)
                .orElseGet(() -> new MenuDtos.RecipeResponse(item.getId(), item.getName(), null, List.of()));
    }

    @Transactional
    public MenuDtos.RecipeResponse saveRecipe(Long menuItemId, MenuDtos.SaveRecipeRequest request) {
        MenuItem item = menuItemRepository.findWithCategoryById(menuItemId)
                .orElseThrow(() -> ApiException.notFound("Menu item not found"));

        Recipe existing = recipeRepository.findByMenuItemId(menuItemId).orElse(null);
        if (request.ingredients() == null || request.ingredients().isEmpty()) {
            if (existing != null) {
                recipeRepository.delete(existing);
                recipeRepository.flush();
            }
            return new MenuDtos.RecipeResponse(item.getId(), item.getName(), null, List.of());
        }

        Set<Long> seen = new HashSet<>();
        for (MenuDtos.RecipeItemRequest ingredient : request.ingredients()) {
            if (!seen.add(ingredient.ingredientId())) {
                throw ApiException.badRequest("Each ingredient can only appear once in a recipe");
            }
        }

        List<Ingredient> ingredients = ingredientRepository.findAllById(seen);
        if (ingredients.size() != seen.size()) {
            throw ApiException.badRequest("One or more ingredients could not be found");
        }

        if (existing != null) {
            recipeRepository.delete(existing);
            recipeRepository.flush();
        }

        Recipe recipe = new Recipe();
        recipe.setMenuItem(item);
        recipe.setNotes(request.notes() == null ? null : request.notes().trim());
        for (MenuDtos.RecipeItemRequest ri : request.ingredients()) {
            Ingredient ingredient = ingredients.stream()
                    .filter(i -> i.getId().equals(ri.ingredientId()))
                    .findFirst().orElseThrow();
            RecipeIngredient link = new RecipeIngredient();
            link.setIngredient(ingredient);
            link.setQuantity(ri.quantity().setScale(3, java.math.RoundingMode.HALF_UP));
            recipe.addIngredient(link);
        }
        Recipe saved = recipeRepository.save(recipe);
        return mapper.toRecipe(saved);
    }

    private void applyCategory(Category category, MenuDtos.CategoryRequest request, String name) {
        category.setName(name);
        category.setDescription(trimToNull(request.description()));
        category.setIcon(request.icon() == null || request.icon().isBlank() ? "🍽️" : request.icon().trim());
        category.setColor(request.color() == null || request.color().isBlank() ? "#4F46E5" : request.color().trim());
        category.setSortOrder(request.sortOrder() == null ? 0 : request.sortOrder());
        category.setActive(request.active());
    }

    private void applyMenuItem(MenuItem item, MenuDtos.MenuItemRequest request, String name) {
        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> ApiException.badRequest("Selected category does not exist"));
        item.setName(name);
        item.setDescription(trimToNull(request.description()));
        item.setPrice(request.price().setScale(2, java.math.RoundingMode.HALF_UP));
        item.setCategory(category);
        item.setImageUrl(trimToNull(request.imageUrl()));
        item.setVegetarian(request.vegetarian());
        item.setAvailable(request.available());
        item.setPrepTimeMinutes(request.prepTimeMinutes() == null ? 15 : request.prepTimeMinutes());
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}

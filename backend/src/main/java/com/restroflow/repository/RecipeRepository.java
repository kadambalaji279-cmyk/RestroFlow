package com.restroflow.repository;

import com.restroflow.entity.Recipe;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface RecipeRepository extends JpaRepository<Recipe, Long> {

    @EntityGraph(attributePaths = {"ingredients", "ingredients.ingredient", "menuItem"})
    Optional<Recipe> findByMenuItemId(Long menuItemId);

    @EntityGraph(attributePaths = {"ingredients", "ingredients.ingredient"})
    List<Recipe> findByMenuItemIdIn(Collection<Long> menuItemIds);

    boolean existsByMenuItemId(Long menuItemId);
}

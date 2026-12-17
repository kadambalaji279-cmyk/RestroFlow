package com.restroflow.repository;

import com.restroflow.entity.InventoryTransaction;
import com.restroflow.enums.InventoryTransactionType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InventoryTransactionRepository extends JpaRepository<InventoryTransaction, Long> {

    boolean existsByIngredientId(Long ingredientId);

    void deleteByIngredientId(Long ingredientId);

    List<InventoryTransaction> findByTypeAndNote(InventoryTransactionType type, String note);

    @EntityGraph(attributePaths = {"ingredient", "createdBy"})
    Page<InventoryTransaction> findByIngredientIdOrderByCreatedAtDesc(Long ingredientId, Pageable pageable);

    @EntityGraph(attributePaths = {"ingredient", "createdBy"})
    Page<InventoryTransaction> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @EntityGraph(attributePaths = {"ingredient", "createdBy"})
    java.util.List<InventoryTransaction> findTop30ByOrderByCreatedAtDesc();
}

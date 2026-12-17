package com.restroflow.repository;

import com.restroflow.entity.MenuItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface MenuItemRepository extends JpaRepository<MenuItem, Long> {

    @Query("""
            select m from MenuItem m join fetch m.category c
            where (:categoryId is null or c.id = :categoryId)
              and (:available is null or m.available = :available)
              and (:search is null or lower(m.name) like lower(concat('%', :search, '%'))
                   or lower(c.name) like lower(concat('%', :search, '%')))
            order by c.sortOrder asc, m.name asc
            """)
    List<MenuItem> search(@Param("categoryId") Long categoryId,
                          @Param("available") Boolean available,
                          @Param("search") String search);

    @Query("select m from MenuItem m join fetch m.category order by m.name asc")
    List<MenuItem> findAllWithCategory();

    @Query("select m from MenuItem m join fetch m.category where m.id = :id")
    Optional<MenuItem> findWithCategoryById(@Param("id") Long id);

    @Query("select m from MenuItem m join fetch m.category where m.id in :ids")
    List<MenuItem> findAllWithCategoryByIdIn(@Param("ids") Collection<Long> ids);

    long countByCategoryId(Long categoryId);

    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);

    long countByAvailableTrue();
}

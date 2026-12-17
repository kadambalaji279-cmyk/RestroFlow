package com.restroflow.repository;

import com.restroflow.entity.RestaurantTable;
import com.restroflow.enums.TableStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface RestaurantTableRepository extends JpaRepository<RestaurantTable, Long> {

    List<RestaurantTable> findAllByOrderByNumberAsc();

    List<RestaurantTable> findByStatusOrderByNumberAsc(TableStatus status);

    Optional<RestaurantTable> findByNumber(String number);

    boolean existsByNumber(String number);

    long countByStatus(TableStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from RestaurantTable t where t.id = :id")
    Optional<RestaurantTable> findForUpdateById(@Param("id") Long id);
}

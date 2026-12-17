package com.restroflow.repository;

import com.restroflow.entity.OrderItem;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    @Query("""
            select oi.itemName, sum(oi.quantity), sum(oi.lineTotal)
            from OrderItem oi
            where oi.order.createdAt between :from and :to
              and oi.order.status <> com.restroflow.enums.OrderStatus.CANCELLED
            group by oi.itemName
            order by sum(oi.quantity) desc
            """)
    List<Object[]> topSellingItems(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to,
                                   Pageable pageable);

    @Query("""
            select c.name, sum(oi.quantity), sum(oi.lineTotal)
            from OrderItem oi
            join oi.menuItem m
            join m.category c
            where oi.order.createdAt between :from and :to
              and oi.order.status <> com.restroflow.enums.OrderStatus.CANCELLED
            group by c.name
            order by sum(oi.lineTotal) desc
            """)
    List<Object[]> categorySales(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    @Query("""
            select oi.menuItem.id, sum(oi.quantity)
            from OrderItem oi
            where oi.order.id = :orderId
            group by oi.menuItem.id
            """)
    List<Object[]> itemQuantitiesForOrder(@Param("orderId") Long orderId);

    boolean existsByMenuItemId(Long menuItemId);
}

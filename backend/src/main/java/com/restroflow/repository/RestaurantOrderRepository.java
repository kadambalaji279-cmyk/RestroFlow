package com.restroflow.repository;

import com.restroflow.entity.RestaurantOrder;
import com.restroflow.enums.OrderStatus;
import com.restroflow.enums.PaymentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface RestaurantOrderRepository extends JpaRepository<RestaurantOrder, Long> {

    @Query(value = """
            select o from RestaurantOrder o
            left join fetch o.table t
            left join fetch o.customer c
            left join fetch o.createdBy u
            where (:status is null or o.status = :status)
              and (:paymentStatus is null or o.paymentStatus = :paymentStatus)
              and (:from is null or o.createdAt >= :from)
              and (:to is null or o.createdAt <= :to)
              and (:search is null
                   or lower(o.orderNumber) like lower(concat('%', :search, '%'))
                   or lower(t.number) like lower(concat('%', :search, '%'))
                   or lower(coalesce(o.customerName, '')) like lower(concat('%', :search, '%'))
                   or lower(coalesce(c.name, '')) like lower(concat('%', :search, '%')))
            order by o.createdAt desc
            """,
            countQuery = """
            select count(o) from RestaurantOrder o
            left join o.table t
            left join o.customer c
            where (:status is null or o.status = :status)
              and (:paymentStatus is null or o.paymentStatus = :paymentStatus)
              and (:from is null or o.createdAt >= :from)
              and (:to is null or o.createdAt <= :to)
              and (:search is null
                   or lower(o.orderNumber) like lower(concat('%', :search, '%'))
                   or lower(t.number) like lower(concat('%', :search, '%'))
                   or lower(coalesce(o.customerName, '')) like lower(concat('%', :search, '%'))
                   or lower(coalesce(c.name, '')) like lower(concat('%', :search, '%')))
            """)
    Page<RestaurantOrder> search(@Param("status") OrderStatus status,
                                 @Param("paymentStatus") PaymentStatus paymentStatus,
                                 @Param("from") LocalDateTime from,
                                 @Param("to") LocalDateTime to,
                                 @Param("search") String search,
                                 Pageable pageable);

    boolean existsByOrderNumber(String orderNumber);

    @Query("""
            select distinct o from RestaurantOrder o
            left join fetch o.items i
            left join fetch i.menuItem mi
            left join fetch o.table t
            left join fetch o.customer c
            left join fetch o.createdBy u
            where o.id = :id
            """)
    Optional<RestaurantOrder> findByIdWithDetails(@Param("id") Long id);

    @Query("""
            select o from RestaurantOrder o
            left join fetch o.table t
            left join fetch o.customer c
            where o.table.id = :tableId and o.status in :statuses
            order by o.createdAt desc
            """)
    List<RestaurantOrder> findActiveByTableId(@Param("tableId") Long tableId,
                                              @Param("statuses") Collection<OrderStatus> statuses);

    @Query("""
            select o from RestaurantOrder o
            left join fetch o.table t
            left join fetch o.customer c
            left join fetch o.createdBy u
            where o.createdAt between :from and :to
              and o.status <> com.restroflow.enums.OrderStatus.CANCELLED
            order by o.createdAt desc
            """)
    List<RestaurantOrder> findForRange(@Param("from") LocalDateTime from,
                                       @Param("to") LocalDateTime to);

    List<RestaurantOrder> findByCreatedAtBetweenAndStatusNotOrderByCreatedAtDesc(
            LocalDateTime from, LocalDateTime to, OrderStatus status, Pageable pageable);

    List<RestaurantOrder> findByCreatedAtBetween(LocalDateTime from, LocalDateTime to);

    long countByCreatedAtBetweenAndStatusNot(LocalDateTime from, LocalDateTime to, OrderStatus status);

    long countByCreatedAtBetween(LocalDateTime from, LocalDateTime to);

    long countByStatusAndCreatedAtBetween(OrderStatus status, LocalDateTime from, LocalDateTime to);

    long countByStatus(OrderStatus status);

    boolean existsByTableId(Long tableId);

    boolean existsByCustomerId(Long customerId);

    long countByPaymentStatusAndStatusNot(PaymentStatus paymentStatus, OrderStatus status);

    @Query("""
            select coalesce(sum(o.totalAmount), 0) from RestaurantOrder o
            where o.createdAt between :from and :to and o.status <> com.restroflow.enums.OrderStatus.CANCELLED
            """)
    BigDecimal sumOrderValueForRange(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    @Query("""
            select coalesce(sum(o.totalAmount), 0) from RestaurantOrder o
            where o.paymentStatus = com.restroflow.enums.PaymentStatus.UNPAID
              and o.status <> com.restroflow.enums.OrderStatus.CANCELLED
            """)
    BigDecimal sumPendingPayments();

    long countByPaymentStatusAndStatusNotAndCreatedAtBetween(
            PaymentStatus paymentStatus, OrderStatus status, LocalDateTime from, LocalDateTime to);

    @Query("""
            select o.status, count(o) from RestaurantOrder o
            where o.createdAt between :from and :to
            group by o.status
            """)
    List<Object[]> countByStatusInRange(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    @Query("""
            select coalesce(c.name, o.customerName, 'Walk-in Customer'), count(o), coalesce(sum(o.totalAmount), 0)
            from RestaurantOrder o left join o.customer c
            where o.createdAt between :from and :to
              and o.status <> com.restroflow.enums.OrderStatus.CANCELLED
            group by coalesce(c.name, o.customerName, 'Walk-in Customer')
            order by coalesce(sum(o.totalAmount), 0) desc
            """)
    List<Object[]> topCustomers(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to,
                                Pageable pageable);

    @Query("""
            select o.customer.id, count(o), coalesce(sum(o.totalAmount), 0)
            from RestaurantOrder o
            where o.customer is not null and o.status <> com.restroflow.enums.OrderStatus.CANCELLED
            group by o.customer.id
            """)
    List<Object[]> customerStats();

    @Query("""
            select o.customer.id, max(o.createdAt)
            from RestaurantOrder o
            where o.customer is not null
            group by o.customer.id
            """)
    List<Object[]> customerLastVisits();

    List<RestaurantOrder> findByCustomerIdOrderByCreatedAtDesc(Long customerId);

    boolean existsByTableIdAndStatusIn(Long tableId, Collection<OrderStatus> statuses);
}

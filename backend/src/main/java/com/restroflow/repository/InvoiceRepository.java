package com.restroflow.repository;

import com.restroflow.entity.Invoice;
import com.restroflow.enums.InvoiceStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {

    Optional<Invoice> findByOrderId(Long orderId);

    Optional<Invoice> findByInvoiceNumber(String invoiceNumber);

    boolean existsByOrderId(Long orderId);

    boolean existsByInvoiceNumber(String invoiceNumber);

    List<Invoice> findByOrderIdIn(java.util.Collection<Long> orderIds);

    @Query("""
            select i from Invoice i
            join fetch i.order o
            join fetch o.table t
            left join fetch o.customer c
            where i.id = :id
            """)
    Optional<Invoice> findWithOrderById(@Param("id") Long id);

    @Query("""
            select i from Invoice i
            join fetch i.order o
            join fetch o.table t
            left join fetch o.customer c
            where i.invoiceNumber = :invoiceNumber
            """)
    Optional<Invoice> findWithOrderByInvoiceNumber(@Param("invoiceNumber") String invoiceNumber);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Invoice i where i.id = :id")
    Optional<Invoice> findForUpdateById(@Param("id") Long id);

    @Query(value = """
            select i from Invoice i
            join fetch i.order o
            join fetch o.table t
            left join fetch o.customer c
            where (:status is null or i.status = :status)
              and (:from is null or i.issuedAt >= :from)
              and (:to is null or i.issuedAt <= :to)
              and (:search is null
                   or lower(i.invoiceNumber) like lower(concat('%', :search, '%'))
                   or lower(o.orderNumber) like lower(concat('%', :search, '%'))
                   or lower(i.customerName) like lower(concat('%', :search, '%'))
                   or lower(i.tableNumber) like lower(concat('%', :search, '%')))
            order by i.issuedAt desc
            """,
            countQuery = """
            select count(i) from Invoice i join i.order o
            where (:status is null or i.status = :status)
              and (:from is null or i.issuedAt >= :from)
              and (:to is null or i.issuedAt <= :to)
              and (:search is null
                   or lower(i.invoiceNumber) like lower(concat('%', :search, '%'))
                   or lower(o.orderNumber) like lower(concat('%', :search, '%'))
                   or lower(i.customerName) like lower(concat('%', :search, '%'))
                   or lower(i.tableNumber) like lower(concat('%', :search, '%')))
            """)
    Page<Invoice> search(@Param("status") InvoiceStatus status,
                         @Param("from") LocalDateTime from,
                         @Param("to") LocalDateTime to,
                         @Param("search") String search,
                         Pageable pageable);

    long countByIssuedAtBetween(LocalDateTime from, LocalDateTime to);

    long countByStatus(InvoiceStatus status);

    long countByStatusAndIssuedAtBetween(InvoiceStatus status, LocalDateTime from, LocalDateTime to);

    @Query("select coalesce(sum(i.totalAmount), 0) from Invoice i where i.status = com.restroflow.enums.InvoiceStatus.UNPAID")
    BigDecimal sumUnpaidInvoices();

    @Query("""
            select coalesce(sum(i.taxAmount), 0) from Invoice i
            where i.status = com.restroflow.enums.InvoiceStatus.PAID
              and i.issuedAt between :from and :to
            """)
    BigDecimal sumPaidTax(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    @Query("""
            select coalesce(sum(i.discountAmount), 0) from Invoice i
            where i.status = com.restroflow.enums.InvoiceStatus.PAID
              and i.issuedAt between :from and :to
            """)
    BigDecimal sumPaidDiscount(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    List<Invoice> findByIssuedAtBetween(LocalDateTime from, LocalDateTime to);
}

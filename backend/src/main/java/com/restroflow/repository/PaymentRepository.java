package com.restroflow.repository;

import com.restroflow.entity.Payment;
import com.restroflow.enums.PaymentMethod;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    Optional<Payment> findByInvoiceId(Long invoiceId);

    boolean existsByInvoiceId(Long invoiceId);

    @EntityGraph(attributePaths = {"invoice", "recordedBy"})
    List<Payment> findByInvoiceIdIn(java.util.Collection<Long> invoiceIds);

    @EntityGraph(attributePaths = {"invoice", "invoice.order", "invoice.order.table", "invoice.order.customer", "recordedBy"})
    @Query(value = """
            select p from Payment p
            join p.invoice i
            join i.order o
            where (:method is null or p.method = :method)
              and (:from is null or p.paidAt >= :from)
              and (:to is null or p.paidAt <= :to)
              and (:search is null
                   or lower(i.invoiceNumber) like lower(concat('%', :search, '%'))
                   or lower(o.orderNumber) like lower(concat('%', :search, '%'))
                   or lower(coalesce(p.reference, '')) like lower(concat('%', :search, '%'))
                   or lower(coalesce(i.customerName, '')) like lower(concat('%', :search, '%')))
            order by p.paidAt desc
            """,
            countQuery = """
            select count(p) from Payment p join p.invoice i join i.order o
            where (:method is null or p.method = :method)
              and (:from is null or p.paidAt >= :from)
              and (:to is null or p.paidAt <= :to)
              and (:search is null
                   or lower(i.invoiceNumber) like lower(concat('%', :search, '%'))
                   or lower(o.orderNumber) like lower(concat('%', :search, '%'))
                   or lower(coalesce(p.reference, '')) like lower(concat('%', :search, '%'))
                   or lower(coalesce(i.customerName, '')) like lower(concat('%', :search, '%')))
            """)
    Page<Payment> search(@Param("method") PaymentMethod method,
                         @Param("from") LocalDateTime from,
                         @Param("to") LocalDateTime to,
                         @Param("search") String search,
                         Pageable pageable);

    @EntityGraph(attributePaths = {"invoice", "invoice.order", "invoice.order.table", "invoice.order.customer", "recordedBy"})
    List<Payment> findByPaidAtBetweenOrderByPaidAtDesc(LocalDateTime from, LocalDateTime to);

    @EntityGraph(attributePaths = {"invoice", "invoice.order", "invoice.order.table", "invoice.order.customer", "recordedBy"})
    List<Payment> findTop8ByOrderByPaidAtDesc();

    @Query("select coalesce(sum(p.amount), 0) from Payment p where p.paidAt between :from and :to")
    BigDecimal sumForRange(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    long countByPaidAtBetween(LocalDateTime from, LocalDateTime to);

    @Query("""
            select p.method, count(p), coalesce(sum(p.amount), 0)
            from Payment p
            where p.paidAt between :from and :to
            group by p.method
            """)
    List<Object[]> statsByMethod(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    @Query("select coalesce(sum(p.amount), 0) from Payment p")
    BigDecimal sumAll();
}

package com.restroflow.repository;

import com.restroflow.entity.Customer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CustomerRepository extends JpaRepository<Customer, Long> {

    @Query("""
            select c from Customer c
            where :search is null
               or lower(c.name) like lower(concat('%', :search, '%'))
               or c.phone like concat('%', :search, '%')
               or lower(coalesce(c.email, '')) like lower(concat('%', :search, '%'))
            order by c.name asc
            """)
    List<Customer> search(@Param("search") String search);

    List<Customer> findAllByOrderByNameAsc();

    Optional<Customer> findByPhone(String phone);

    boolean existsByPhone(String phone);

    boolean existsByPhoneAndIdNot(String phone, Long id);
}

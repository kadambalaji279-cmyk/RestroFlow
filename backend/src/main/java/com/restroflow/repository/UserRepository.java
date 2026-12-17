package com.restroflow.repository;

import com.restroflow.entity.User;
import com.restroflow.enums.Role;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    List<User> findAllByOrderByNameAsc();

    long countByRoleAndActiveTrue(Role role);

    long countByRole(Role role);
}

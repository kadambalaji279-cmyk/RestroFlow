package com.restroflow.repository;

import com.restroflow.entity.RestaurantSettings;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RestaurantSettingsRepository extends JpaRepository<RestaurantSettings, Long> {

    Optional<RestaurantSettings> findFirstByOrderByIdAsc();
}

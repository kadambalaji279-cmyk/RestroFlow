package com.restroflow.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "menu_items", indexes = {
        @Index(name = "idx_menu_items_category", columnList = "category_id"),
        @Index(name = "idx_menu_items_available", columnList = "available"),
        @Index(name = "idx_menu_items_name", columnList = "name")
})
@Getter
@Setter
@NoArgsConstructor
public class MenuItem extends BaseEntity {

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 500)
    private String description;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal price;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    @Column(nullable = false)
    private boolean vegetarian = true;

    @Column(nullable = false)
    private boolean available = true;

    @Column(name = "prep_time_minutes", nullable = false)
    private Integer prepTimeMinutes = 15;
}

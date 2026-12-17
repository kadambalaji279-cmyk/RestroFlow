package com.restroflow.entity;

import com.restroflow.enums.TableStatus;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "restaurant_tables", indexes = {
        @Index(name = "idx_tables_number", columnList = "table_number", unique = true),
        @Index(name = "idx_tables_status", columnList = "status")
})
@Getter
@Setter
@NoArgsConstructor
public class RestaurantTable extends BaseEntity {

    @Column(name = "table_number", nullable = false, unique = true, length = 20)
    private String number;

    @Column(nullable = false)
    private Integer capacity;

    @Column(length = 80)
    private String location;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TableStatus status = TableStatus.AVAILABLE;
}

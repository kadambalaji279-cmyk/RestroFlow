package com.restroflow.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "restaurant_settings")
@Getter
@Setter
@NoArgsConstructor
public class RestaurantSettings extends BaseEntity {

    @Column(name = "restaurant_name", nullable = false, length = 120)
    private String restaurantName = "RestroFlow";

    @Column(length = 255)
    private String address;

    @Column(length = 30)
    private String phone;

    @Column(length = 160)
    private String email;

    @Column(name = "gst_number", length = 30)
    private String gstNumber;

    @Column(name = "gst_percentage", nullable = false, precision = 5, scale = 2)
    private BigDecimal gstPercentage = new BigDecimal("5.00");

    @Column(nullable = false, length = 10)
    private String currency = "INR";

    @Column(name = "invoice_prefix", nullable = false, length = 20)
    private String invoicePrefix = "RF-INV";

    @Column(name = "logo_url", length = 500)
    private String logoUrl;

    @Column(name = "footer_note", length = 300)
    private String footerNote = "Thank you for dining with us!";

    @Column(length = 160)
    private String website;
}

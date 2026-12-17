package com.restroflow.service;

import com.restroflow.dto.SettingsDtos;
import com.restroflow.entity.RestaurantSettings;
import com.restroflow.exception.ApiException;
import com.restroflow.mapper.DtoMapper;
import com.restroflow.repository.RestaurantSettingsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class SettingsService {

    private final RestaurantSettingsRepository settingsRepository;
    private final DtoMapper mapper;

    @Transactional
    public RestaurantSettings getSettings() {
        return settingsRepository.findFirstByOrderByIdAsc().orElseGet(this::createDefault);
    }

    @Transactional(readOnly = true)
    public SettingsDtos.RestaurantSettingsResponse getSettingsResponse() {
        return mapper.toSettings(getSettings());
    }

    @Transactional(readOnly = true)
    public SettingsDtos.PublicSettingsResponse getPublicSettings() {
        return mapper.toPublicSettings(getSettings());
    }

    @Transactional
    public SettingsDtos.RestaurantSettingsResponse update(SettingsDtos.UpdateSettingsRequest request) {
        RestaurantSettings settings = getSettings();
        settings.setRestaurantName(request.restaurantName().trim());
        settings.setAddress(request.address().trim());
        settings.setPhone(request.phone().trim());
        settings.setEmail(request.email().trim().toLowerCase());
        settings.setGstNumber(trimToNull(request.gstNumber()));
        settings.setGstPercentage(request.gstPercentage().setScale(2, java.math.RoundingMode.HALF_UP));
        settings.setCurrency(request.currency().trim().toUpperCase());
        settings.setInvoicePrefix(request.invoicePrefix().trim().toUpperCase());
        settings.setLogoUrl(trimToNull(request.logoUrl()));
        settings.setFooterNote(trimToNull(request.footerNote()));
        settings.setWebsite(trimToNull(request.website()));
        return mapper.toSettings(settingsRepository.save(settings));
    }

    @Transactional
    public SettingsDtos.RestaurantSettingsResponse updateLogo(String logoUrl) {
        RestaurantSettings settings = getSettings();
        settings.setLogoUrl(logoUrl);
        return mapper.toSettings(settingsRepository.save(settings));
    }

    public BigDecimal currentTaxRate() {
        return getSettings().getGstPercentage();
    }

    private RestaurantSettings createDefault() {
        RestaurantSettings settings = new RestaurantSettings();
        settings.setRestaurantName("RestroFlow Kitchen & Bar");
        settings.setAddress("24, 100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038");
        settings.setPhone("+91 80 4567 8900");
        settings.setEmail("hello@restroflow.com");
        settings.setGstNumber("29ABCDE1234F1Z5");
        settings.setGstPercentage(new BigDecimal("5.00"));
        settings.setCurrency("INR");
        settings.setInvoicePrefix("RF-INV");
        settings.setFooterNote("Thank you for dining with us. Visit again soon!");
        settings.setWebsite("www.restroflow.com");
        if (settingsRepository.count() > 0) {
            throw ApiException.conflict("Restaurant settings already exist");
        }
        return settingsRepository.save(settings);
    }

    private String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}

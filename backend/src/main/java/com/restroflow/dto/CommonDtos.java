package com.restroflow.dto;

import org.springframework.data.domain.Page;

import java.math.BigDecimal;
import java.util.List;

public final class CommonDtos {

    private CommonDtos() {
    }

    public record PageResponse<T>(
            List<T> content,
            int page,
            int size,
            long totalElements,
            int totalPages
    ) {
        public static <T> PageResponse<T> from(Page<T> page) {
            return new PageResponse<>(page.getContent(), page.getNumber(), page.getSize(),
                    page.getTotalElements(), page.getTotalPages());
        }
    }

    public record MessageResponse(String message) {
    }

    public record ChartPoint(String label, BigDecimal value, long count) {
    }

    public record NamedCount(String name, long count) {
    }
}

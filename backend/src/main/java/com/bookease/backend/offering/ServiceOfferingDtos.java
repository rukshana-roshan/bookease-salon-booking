package com.bookease.backend.offering;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public final class ServiceOfferingDtos {

    private ServiceOfferingDtos() {}

    public record ServiceRequest(
            @NotBlank @Size(max = 120) String name,
            @Size(max = 2000) String description,
            @NotNull @Min(5) @Max(480) Integer durationMinutes,
            @NotNull @DecimalMin("0.00") @Digits(integer = 8, fraction = 2) BigDecimal price,
            Boolean active
    ) {}

    public record ServiceResponse(Long id, String name, String description, int durationMinutes,
                                  BigDecimal price, boolean active) {
        public static ServiceResponse from(ServiceOffering s) {
            return new ServiceResponse(s.getId(), s.getName(), s.getDescription(),
                    s.getDurationMinutes(), s.getPrice(), s.isActive());
        }
    }
}

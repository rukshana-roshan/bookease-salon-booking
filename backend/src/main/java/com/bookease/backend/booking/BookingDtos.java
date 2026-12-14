package com.bookease.backend.booking;

import com.bookease.backend.customer.CustomerDtos.CustomerRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class BookingDtos {

    private BookingDtos() {}

    public record CreateBookingRequest(
            @NotNull Long serviceId,
            @NotNull Long staffId,
            @NotNull Instant startTime,
            @Size(max = 500) String notes
    ) {}

    public record UpdateStatusRequest(@NotNull BookingStatus status) {}

    /**
     * The salon books for a customer (phone call or walk-in): either an existing customerId,
     * or newCustomer details to create them on the spot.
     */
    public record AdminCreateBookingRequest(
            Long customerId,
            @Valid CustomerRequest newCustomer,
            @NotNull Long serviceId,
            @NotNull Long staffId,
            @NotNull Instant startTime,
            @Size(max = 500) String notes
    ) {}

    /** Reschedule or change a confirmed booking. */
    public record UpdateBookingRequest(
            @NotNull Long serviceId,
            @NotNull Long staffId,
            @NotNull Instant startTime,
            @Size(max = 500) String notes
    ) {}

    public record SlotResponse(Instant start, Instant end) {}

    public record AvailabilityResponse(LocalDate date, Long serviceId, Long staffId, List<SlotResponse> slots) {}

    public record BookingResponse(
            Long id,
            Instant startTime,
            Instant endTime,
            BookingStatus status,
            String notes,
            Long serviceId,
            String serviceName,
            BigDecimal price,
            Long staffId,
            String staffName,
            Long customerId,
            String customerName,
            String customerEmail,
            String customerPhone
    ) {
        public static BookingResponse from(Booking b) {
            return new BookingResponse(
                    b.getId(), b.getStartTime(), b.getEndTime(), b.getStatus(), b.getNotes(),
                    b.getService().getId(), b.getService().getName(), b.getPrice(),
                    b.getStaff().getId(), b.getStaff().getName(),
                    b.getCustomer().getId(), b.getCustomer().getFullName(),
                    b.getCustomer().getEmail(), b.getCustomer().getPhone());
        }
    }
}

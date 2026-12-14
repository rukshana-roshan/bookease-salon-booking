package com.bookease.backend.customer;

import com.bookease.backend.booking.BookingDtos.BookingResponse;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class CustomerDtos {

    private CustomerDtos() {}

    /** Used to add or edit a customer. Email is optional for walk-ins. */
    public record CustomerRequest(
            @NotBlank @Size(max = 120) String fullName,
            @Email @Size(max = 255) String email,
            @Pattern(regexp = "^$|^\\+?[0-9 ]{7,20}$", message = "must be a valid phone number") String phone
    ) {}

    public record CustomerSummary(
            Long id,
            String fullName,
            String email,
            String phone,
            Instant createdAt,
            long bookingCount,
            Instant lastVisit,
            BigDecimal totalSpent
    ) {}

    public record CustomerDetail(CustomerSummary customer, List<BookingResponse> bookings) {}
}

package com.bookease.backend.booking;

import com.bookease.backend.booking.BookingDtos.*;
import com.bookease.backend.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api")
public class BookingController {

    private final BookingService bookingService;
    private final AvailabilityService availabilityService;

    public BookingController(BookingService bookingService, AvailabilityService availabilityService) {
        this.bookingService = bookingService;
        this.availabilityService = availabilityService;
    }

    // ---- public ----

    @GetMapping("/availability")
    public AvailabilityResponse availability(@RequestParam Long serviceId,
                                             @RequestParam Long staffId,
                                             @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                             @RequestParam(required = false) Long excludeBookingId,
                                             @AuthenticationPrincipal AuthenticatedUser user) {
        // Only the salon can ask "what would be free if this booking moved?"
        Long exclude = user != null && user.isAdmin() ? excludeBookingId : null;
        var slots = availabilityService.findSlots(serviceId, staffId, date, exclude).stream()
                .map(s -> new SlotResponse(s.start(), s.end()))
                .toList();
        return new AvailabilityResponse(date, serviceId, staffId, slots);
    }

    // ---- logged-in customers ----

    @PostMapping("/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse create(@AuthenticationPrincipal AuthenticatedUser user,
                                  @Valid @RequestBody CreateBookingRequest req) {
        return bookingService.create(user, req);
    }

    @GetMapping("/bookings/me")
    public List<BookingResponse> mine(@AuthenticationPrincipal AuthenticatedUser user) {
        return bookingService.forCustomer(user);
    }

    @PostMapping("/bookings/{id}/cancel")
    public BookingResponse cancel(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return bookingService.cancel(user, id);
    }

    // ---- admin (protected by SecurityConfig: /api/admin/** needs ROLE_ADMIN) ----

    @GetMapping("/admin/bookings")
    public List<BookingResponse> adminList(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return bookingService.inRange(from, to);
    }

    @PostMapping("/admin/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse adminCreate(@Valid @RequestBody AdminCreateBookingRequest req) {
        return bookingService.adminCreate(req);
    }

    @PutMapping("/admin/bookings/{id}")
    public BookingResponse adminUpdate(@PathVariable Long id, @Valid @RequestBody UpdateBookingRequest req) {
        return bookingService.adminUpdate(id, req);
    }

    @DeleteMapping("/admin/bookings/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void adminDelete(@PathVariable Long id) {
        bookingService.adminDelete(id);
    }

    @PatchMapping("/admin/bookings/{id}/status")
    public BookingResponse updateStatus(@AuthenticationPrincipal AuthenticatedUser user,
                                        @PathVariable Long id,
                                        @Valid @RequestBody UpdateStatusRequest req) {
        return bookingService.updateStatus(user, id, req.status());
    }
}

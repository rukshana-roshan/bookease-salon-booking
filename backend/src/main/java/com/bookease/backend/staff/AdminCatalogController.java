package com.bookease.backend.staff;

import com.bookease.backend.booking.BookingRepository;
import com.bookease.backend.common.BadRequestException;
import com.bookease.backend.common.ConflictException;
import com.bookease.backend.common.NotFoundException;
import com.bookease.backend.offering.ServiceOfferingRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

/**
 * Admin-only catalogue actions (all under /api/admin/**, so SecurityConfig requires ROLE_ADMIN):
 * permanent deletes and staff time off.
 */
@RestController
@RequestMapping("/api/admin")
public class AdminCatalogController {

    public record TimeOffRequest(@NotNull LocalDate date, @Size(max = 200) String reason) {}

    public record TimeOffResponse(Long id, LocalDate date, String reason) {
        static TimeOffResponse from(StaffTimeOff t) {
            return new TimeOffResponse(t.getId(), t.getOffDate(), t.getReason());
        }
    }

    private final StaffRepository staff;
    private final StaffTimeOffRepository timeOff;
    private final ServiceOfferingRepository services;
    private final BookingRepository bookings;
    private final Clock clock;

    public AdminCatalogController(StaffRepository staff, StaffTimeOffRepository timeOff,
                                  ServiceOfferingRepository services, BookingRepository bookings, Clock clock) {
        this.staff = staff;
        this.timeOff = timeOff;
        this.services = services;
        this.bookings = bookings;
        this.clock = clock;
    }

    /** Permanently deletes a service that was never booked. Booked services should be hidden instead. */
    @DeleteMapping("/services/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteService(@PathVariable Long id) {
        var s = services.findById(id).orElseThrow(() -> new NotFoundException("Service not found"));
        if (bookings.existsByService_Id(id)) {
            throw new ConflictException("This service has bookings, so it can't be deleted. Hide it instead.");
        }
        services.delete(s);
    }

    /** Permanently deletes a staff member with no bookings (their hours and time off go too). */
    @DeleteMapping("/staff/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteStaff(@PathVariable Long id) {
        var s = staff.findById(id).orElseThrow(() -> new NotFoundException("Staff member not found"));
        if (bookings.existsByStaff_Id(id)) {
            throw new ConflictException("This person has bookings, so they can't be deleted. Pause their bookings instead.");
        }
        staff.delete(s);
    }

    @GetMapping("/staff/{id}/time-off")
    public List<TimeOffResponse> listTimeOff(@PathVariable Long id) {
        requireStaff(id);
        LocalDate today = LocalDate.now(clock);
        return timeOff.findByStaffIdAndOffDateGreaterThanEqualOrderByOffDateAsc(id, today.minusDays(1)).stream()
                .map(TimeOffResponse::from).toList();
    }

    @PostMapping("/staff/{id}/time-off")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public TimeOffResponse addTimeOff(@PathVariable Long id, @Valid @RequestBody TimeOffRequest req) {
        requireStaff(id);
        if (req.date().isBefore(LocalDate.now(clock).minusDays(1))) {
            throw new BadRequestException("Time off must be today or later");
        }
        if (timeOff.existsByStaffIdAndOffDate(id, req.date())) {
            throw new ConflictException("That day is already marked as time off");
        }
        String reason = req.reason() == null || req.reason().isBlank() ? null : req.reason().trim();
        return TimeOffResponse.from(timeOff.save(new StaffTimeOff(id, req.date(), reason)));
    }

    @DeleteMapping("/staff/{id}/time-off/{offId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void removeTimeOff(@PathVariable Long id, @PathVariable Long offId) {
        var t = timeOff.findById(offId)
                .filter(x -> x.getStaffId().equals(id))
                .orElseThrow(() -> new NotFoundException("Time off not found"));
        timeOff.delete(t);
    }

    private void requireStaff(Long id) {
        if (!staff.existsById(id)) {
            throw new NotFoundException("Staff member not found");
        }
    }
}

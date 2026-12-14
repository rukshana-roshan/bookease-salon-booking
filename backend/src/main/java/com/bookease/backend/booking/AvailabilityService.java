package com.bookease.backend.booking;

import com.bookease.backend.booking.SlotCalculator.Slot;
import com.bookease.backend.booking.SlotCalculator.TakenRange;
import com.bookease.backend.common.BadRequestException;
import com.bookease.backend.common.NotFoundException;
import com.bookease.backend.config.AppProperties;
import com.bookease.backend.offering.ServiceOffering;
import com.bookease.backend.offering.ServiceOfferingRepository;
import com.bookease.backend.staff.Staff;
import com.bookease.backend.staff.StaffRepository;
import com.bookease.backend.staff.StaffTimeOffRepository;
import com.bookease.backend.staff.WorkingHoursRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@Service
public class AvailabilityService {

    /** How far ahead customers may book. */
    static final int MAX_DAYS_AHEAD = 60;

    private final ServiceOfferingRepository services;
    private final StaffRepository staff;
    private final WorkingHoursRepository hours;
    private final StaffTimeOffRepository timeOff;
    private final BookingRepository bookings;
    private final AppProperties props;
    private final Clock clock;

    public AvailabilityService(ServiceOfferingRepository services, StaffRepository staff,
                               WorkingHoursRepository hours, StaffTimeOffRepository timeOff,
                               BookingRepository bookings, AppProperties props, Clock clock) {
        this.timeOff = timeOff;
        this.services = services;
        this.staff = staff;
        this.hours = hours;
        this.bookings = bookings;
        this.props = props;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<Slot> findSlots(Long serviceId, Long staffId, LocalDate date) {
        return findSlots(serviceId, staffId, date, null);
    }

    /** As above; excludeBookingId treats that booking's own time as free (used when rescheduling it). */
    @Transactional(readOnly = true)
    public List<Slot> findSlots(Long serviceId, Long staffId, LocalDate date, Long excludeBookingId) {
        ServiceOffering service = activeService(serviceId);
        Staff member = activeStaff(staffId);
        ZoneId zone = props.zoneId();

        LocalDate today = LocalDate.now(clock.withZone(zone));
        if (date.isBefore(today) || date.isAfter(today.plusDays(MAX_DAYS_AHEAD))) {
            return List.of();
        }

        if (timeOff.existsByStaffIdAndOffDate(member.getId(), date)) {
            return List.of(); // on leave
        }

        var workDay = hours.findByStaffIdAndDayOfWeek(member.getId(), date.getDayOfWeek().getValue());
        if (workDay.isEmpty()) {
            return List.of(); // day off
        }
        var wh = workDay.get();

        var dayStart = date.atTime(wh.getStartTime()).atZone(zone).toInstant();
        var dayEnd = date.atTime(wh.getEndTime()).atZone(zone).toInstant();
        List<TakenRange> taken = bookings.findActiveOverlapping(member.getId(), dayStart, dayEnd, excludeBookingId == null ? -1L : excludeBookingId).stream()
                .map(b -> new TakenRange(b.getStartTime(), b.getEndTime()))
                .toList();

        return SlotCalculator.availableSlots(date, wh.getStartTime(), wh.getEndTime(), zone,
                service.getDurationMinutes(), props.slotIntervalMinutes(), taken, clock.instant());
    }

    public ServiceOffering activeService(Long id) {
        ServiceOffering s = services.findById(id).orElseThrow(() -> new NotFoundException("Service not found"));
        if (!s.isActive()) {
            throw new BadRequestException("This service is no longer offered");
        }
        return s;
    }

    public Staff activeStaff(Long id) {
        Staff s = staff.findById(id).orElseThrow(() -> new NotFoundException("Staff member not found"));
        if (!s.isActive()) {
            throw new BadRequestException("This staff member is not taking bookings");
        }
        return s;
    }
}

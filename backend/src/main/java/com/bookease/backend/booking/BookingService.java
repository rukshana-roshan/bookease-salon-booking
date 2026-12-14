package com.bookease.backend.booking;

import com.bookease.backend.booking.BookingDtos.BookingResponse;
import com.bookease.backend.booking.BookingDtos.AdminCreateBookingRequest;
import com.bookease.backend.booking.BookingDtos.CreateBookingRequest;
import com.bookease.backend.booking.BookingDtos.UpdateBookingRequest;
import com.bookease.backend.common.BadRequestException;
import com.bookease.backend.common.ConflictException;
import com.bookease.backend.common.NotFoundException;
import com.bookease.backend.config.AppProperties;
import com.bookease.backend.security.AuthenticatedUser;
import com.bookease.backend.customer.CustomerService;
import com.bookease.backend.user.User;
import com.bookease.backend.user.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Service
public class BookingService {

    private final BookingRepository bookings;
    private final AvailabilityService availability;
    private final UserRepository users;
    private final CustomerService customers;
    private final AppProperties props;
    private final Clock clock;

    public BookingService(BookingRepository bookings, AvailabilityService availability,
                          UserRepository users, CustomerService customers, AppProperties props, Clock clock) {
        this.customers = customers;
        this.bookings = bookings;
        this.availability = availability;
        this.users = users;
        this.props = props;
        this.clock = clock;
    }

    /**
     * Two layers of protection against double booking:
     * 1. Check the requested time is one of the currently free slots (friendly error).
     * 2. The database exclusion constraint "no_overlapping_bookings" rejects any overlap
     *    that slips through when two requests race (handled in GlobalExceptionHandler).
     */
    @Transactional
    public BookingResponse create(AuthenticatedUser caller, CreateBookingRequest req) {
        Booking b = new Booking();
        b.setCustomer(users.getReferenceById(caller.id()));
        b.setStatus(BookingStatus.CONFIRMED);
        return place(b, req.serviceId(), req.staffId(), req.startTime(), req.notes());
    }

    /** The salon books on a customer's behalf, optionally adding them as a new customer first. */
    @Transactional
    public BookingResponse adminCreate(AdminCreateBookingRequest req) {
        User customer;
        if (req.customerId() != null) {
            customer = customers.find(req.customerId());
        } else if (req.newCustomer() != null) {
            customer = customers.createUser(req.newCustomer());
        } else {
            throw new BadRequestException("Choose a customer or enter a new customer's name");
        }
        Booking b = new Booking();
        b.setCustomer(customer);
        b.setStatus(BookingStatus.CONFIRMED);
        return place(b, req.serviceId(), req.staffId(), req.startTime(), req.notes());
    }

    /** Reschedule: new service, stylist and/or time. The booking's own current time counts as free. */
    @Transactional
    public BookingResponse adminUpdate(Long bookingId, UpdateBookingRequest req) {
        Booking b = load(bookingId);
        if (b.getStatus() != BookingStatus.CONFIRMED) {
            throw new BadRequestException("Only confirmed bookings can be changed");
        }
        boolean sameService = b.getService().getId().equals(req.serviceId());
        BigDecimal keptPrice = b.getPrice();
        BookingResponse res = place(b, req.serviceId(), req.staffId(), req.startTime(), req.notes());
        if (sameService) {
            b.setPrice(keptPrice); // keep the price that was quoted
            return BookingResponse.from(b);
        }
        return res;
    }

    @Transactional
    public void adminDelete(Long bookingId) {
        bookings.delete(load(bookingId));
    }

    /** Shared by create, adminCreate and adminUpdate. */
    private BookingResponse place(Booking b, Long serviceId, Long staffId, Instant start, String notes) {
        var service = availability.activeService(serviceId);
        var staff = availability.activeStaff(staffId);

        LocalDate date = start.atZone(props.zoneId()).toLocalDate();
        boolean isFree = availability.findSlots(serviceId, staffId, date, b.getId()).stream()
                .anyMatch(slot -> slot.start().equals(start));
        if (!isFree) {
            throw new ConflictException("That time is not available. Please choose another slot.");
        }

        b.setService(service);
        b.setStaff(staff);
        b.setStartTime(start);
        b.setEndTime(start.plusSeconds(service.getDurationMinutes() * 60L));
        b.setPrice(service.getPrice());
        b.setNotes(notes == null || notes.isBlank() ? null : notes.trim());
        // saveAndFlush sends the SQL now, so a constraint violation is raised inside this method.
        Booking saved = bookings.saveAndFlush(b);
        return BookingResponse.from(load(saved.getId()));
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> forCustomer(AuthenticatedUser caller) {
        return bookings.findForCustomer(caller.id()).stream().map(BookingResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> inRange(LocalDate from, LocalDate to) {
        if (to.isBefore(from)) {
            throw new BadRequestException("'to' must not be before 'from'");
        }
        if (from.plusDays(92).isBefore(to)) {
            throw new BadRequestException("Please request at most 3 months at a time");
        }
        var zone = props.zoneId();
        return bookings.findInRange(from.atStartOfDay(zone).toInstant(), to.plusDays(1).atStartOfDay(zone).toInstant())
                .stream().map(BookingResponse::from).toList();
    }

    @Transactional
    public BookingResponse cancel(AuthenticatedUser caller, Long bookingId) {
        Booking b = load(bookingId);
        if (!caller.isAdmin() && !b.getCustomer().getId().equals(caller.id())) {
            // Don't reveal that someone else's booking exists.
            throw new NotFoundException("Booking not found");
        }
        if (b.getStatus() != BookingStatus.CONFIRMED) {
            throw new BadRequestException("Only confirmed bookings can be cancelled");
        }
        if (!caller.isAdmin() && !b.getStartTime().isAfter(clock.instant())) {
            throw new BadRequestException("This appointment has already started");
        }
        b.setStatus(BookingStatus.CANCELLED);
        return BookingResponse.from(b);
    }

    @Transactional
    public BookingResponse updateStatus(AuthenticatedUser caller, Long bookingId, BookingStatus status) {
        if (!caller.isAdmin()) {
            throw new AccessDeniedException("Admins only");
        }
        Booking b = load(bookingId);
        if (b.getStatus() == BookingStatus.CANCELLED && status != BookingStatus.CANCELLED) {
            // Re-activating could overlap a booking made after the cancellation.
            throw new BadRequestException("A cancelled booking cannot be re-opened. Create a new booking instead.");
        }
        b.setStatus(status);
        return BookingResponse.from(b);
    }

    private Booking load(Long id) {
        return bookings.findDetailed(id).orElseThrow(() -> new NotFoundException("Booking not found"));
    }
}

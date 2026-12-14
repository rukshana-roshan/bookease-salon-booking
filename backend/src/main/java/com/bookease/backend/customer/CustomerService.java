package com.bookease.backend.customer;

import com.bookease.backend.booking.BookingDtos.BookingResponse;
import com.bookease.backend.booking.BookingRepository;
import com.bookease.backend.common.ConflictException;
import com.bookease.backend.common.NotFoundException;
import com.bookease.backend.customer.CustomerDtos.CustomerDetail;
import com.bookease.backend.customer.CustomerDtos.CustomerRequest;
import com.bookease.backend.customer.CustomerDtos.CustomerSummary;
import com.bookease.backend.user.Role;
import com.bookease.backend.user.User;
import com.bookease.backend.user.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/** Admin-side customer management: list with visit stats, add walk-ins, edit, delete. */
@Service
public class CustomerService {

    private record Stats(long count, Instant lastVisit, BigDecimal spent) {}

    private final UserRepository users;
    private final BookingRepository bookings;
    private final PasswordEncoder passwordEncoder;

    public CustomerService(UserRepository users, BookingRepository bookings, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.bookings = bookings;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public List<CustomerSummary> list(String query) {
        Map<Long, Stats> stats = stats();
        String q = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        return users.findByRoleOrderByFullNameAsc(Role.CUSTOMER).stream()
                .filter(u -> q.isEmpty() || matches(u, q))
                .map(u -> summary(u, stats.get(u.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public CustomerDetail get(Long id) {
        User u = find(id);
        List<BookingResponse> history = bookings.findForCustomer(id).stream().map(BookingResponse::from).toList();
        return new CustomerDetail(summary(u, stats().get(id)), history);
    }

    @Transactional
    public CustomerSummary create(CustomerRequest req) {
        return summary(createUser(req), null);
    }

    /** Also used when the salon books for someone new (phone call or walk-in). */
    @Transactional
    public User createUser(CustomerRequest req) {
        String email = normaliseEmail(req.email());
        if (email != null && users.existsByEmail(email)) {
            throw new ConflictException("A customer with this email already exists");
        }
        User u = new User();
        u.setFullName(req.fullName().trim());
        u.setEmail(email);
        u.setPhone(blankToNull(req.phone()));
        u.setRole(Role.CUSTOMER);
        // They can't log in until they reset it; the salon manages their bookings.
        u.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
        return users.save(u);
    }

    @Transactional
    public CustomerSummary update(Long id, CustomerRequest req) {
        User u = find(id);
        String email = normaliseEmail(req.email());
        if (email != null && !email.equals(u.getEmail()) && users.existsByEmail(email)) {
            throw new ConflictException("A customer with this email already exists");
        }
        u.setFullName(req.fullName().trim());
        u.setEmail(email);
        u.setPhone(blankToNull(req.phone()));
        return summary(u, stats().get(id));
    }

    @Transactional
    public void delete(Long id) {
        User u = find(id);
        if (bookings.existsByCustomer_Id(id)) {
            throw new ConflictException("This customer has booking history, so they can't be deleted. Edit their details instead.");
        }
        users.delete(u);
    }

    public User find(Long id) {
        return users.findById(id)
                .filter(u -> u.getRole() == Role.CUSTOMER)
                .orElseThrow(() -> new NotFoundException("Customer not found"));
    }

    private Map<Long, Stats> stats() {
        Map<Long, Stats> map = new HashMap<>();
        for (Object[] row : bookings.customerStats()) {
            BigDecimal spent = row[3] == null ? BigDecimal.ZERO : (BigDecimal) row[3];
            map.put((Long) row[0], new Stats((Long) row[1], (Instant) row[2], spent));
        }
        return map;
    }

    private static CustomerSummary summary(User u, Stats s) {
        return new CustomerSummary(u.getId(), u.getFullName(), u.getEmail(), u.getPhone(), u.getCreatedAt(),
                s == null ? 0 : s.count(), s == null ? null : s.lastVisit(), s == null ? BigDecimal.ZERO : s.spent());
    }

    private static boolean matches(User u, String q) {
        return u.getFullName().toLowerCase(Locale.ROOT).contains(q)
                || (u.getEmail() != null && u.getEmail().contains(q))
                || (u.getPhone() != null && u.getPhone().replace(" ", "").contains(q.replace(" ", "")));
    }

    private static String normaliseEmail(String email) {
        return email == null || email.isBlank() ? null : email.trim().toLowerCase(Locale.ROOT);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}

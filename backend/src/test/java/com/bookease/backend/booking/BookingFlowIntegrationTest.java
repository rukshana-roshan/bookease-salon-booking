package com.bookease.backend.booking;

import com.bookease.backend.offering.ServiceOfferingRepository;
import com.bookease.backend.staff.StaffRepository;
import com.bookease.backend.user.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Runs the real app against a real PostgreSQL in Docker (Testcontainers).
 * Skipped automatically if Docker is not running.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
class BookingFlowIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired BookingRepository bookings;
    @Autowired ServiceOfferingRepository services;
    @Autowired StaffRepository staff;
    @Autowired UserRepository users;

    private final LocalDate nextMonday = LocalDate.now(ZoneId.of("Asia/Colombo"))
            .plusDays(2).with(TemporalAdjusters.next(DayOfWeek.MONDAY));

    @Test
    void customerCanBookAndTheSameSlotCannotBeBookedTwice() throws Exception {
        String alice = register("alice");
        String bob = register("bob");
        Instant slot = firstFreeSlot();

        String body = bookingBody(slot);
        JsonNode created = postJson("/api/bookings", body, alice, 201);
        assertThat(created.get("status").asText()).isEqualTo("CONFIRMED");

        // Same slot again, by another customer: rejected.
        postJson("/api/bookings", body, bob, 409);

        // After Alice cancels, the slot is free for Bob.
        mvc.perform(post("/api/bookings/" + created.get("id").asLong() + "/cancel")
                        .header("Authorization", "Bearer " + alice))
                .andExpect(status().isOk());
        postJson("/api/bookings", body, bob, 201);
    }

    @Test
    void customersCannotCancelOtherPeoplesBookings() throws Exception {
        String alice = register("carol");
        String mallory = register("mallory");
        JsonNode created = postJson("/api/bookings", bookingBody(firstFreeSlot()), alice, 201);

        mvc.perform(post("/api/bookings/" + created.get("id").asLong() + "/cancel")
                        .header("Authorization", "Bearer " + mallory))
                .andExpect(status().isNotFound());
    }

    @Test
    void customersCannotUseAdminEndpoints() throws Exception {
        String token = register("dave");
        mvc.perform(get("/api/admin/bookings?from=2030-01-01&to=2030-01-02")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/bookings/me")).andExpect(status().isUnauthorized());
    }

    /** Proves the database itself blocks overlaps, even if the service-level check is bypassed (a race). */
    @Test
    void databaseRejectsOverlappingBookingsEvenWithoutTheServiceCheck() throws Exception {
        register("erin");
        var customer = users.findByEmail("erin@test.local").orElseThrow();
        var service = services.findById(1L).orElseThrow();
        var stylist = staff.findById(1L).orElseThrow();
        Instant start = nextMonday.plusWeeks(1).atTime(10, 0).atZone(ZoneId.of("Asia/Colombo")).toInstant();

        bookings.saveAndFlush(newBooking(customer, service, stylist, start, start.plusSeconds(1800)));

        assertThatThrownBy(() -> bookings.saveAndFlush(
                newBooking(customer, service, stylist, start.plusSeconds(900), start.plusSeconds(2700))))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void adminCanRescheduleIntoTheBookingsOwnTimeAndDeleteIt() throws Exception {
        String customer = register("frank");
        Instant slot = firstFreeSlot();
        JsonNode created = postJson("/api/bookings", bookingBody(slot), customer, 201);
        long id = created.get("id").asLong();
        String admin = postJson("/api/auth/login",
                "{\"email\":\"admin@bookease.local\",\"password\":\"admin12345\"}", null, 200).get("token").asText();

        // Moving to the same time is allowed: the booking doesn't clash with itself.
        mvc.perform(put("/api/admin/bookings/" + id)
                        .header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serviceId\":1,\"staffId\":1,\"startTime\":\"" + slot + "\",\"notes\":\"moved\"}"))
                .andExpect(status().isOk());

        mvc.perform(delete("/api/admin/bookings/" + id).header("Authorization", "Bearer " + admin))
                .andExpect(status().isNoContent());
    }

    // ---- helpers ----

    private Booking newBooking(com.bookease.backend.user.User c, com.bookease.backend.offering.ServiceOffering s,
                               com.bookease.backend.staff.Staff st, Instant start, Instant end) {
        Booking b = new Booking();
        b.setCustomer(c);
        b.setService(s);
        b.setStaff(st);
        b.setStartTime(start);
        b.setEndTime(end);
        b.setPrice(s.getPrice());
        return b;
    }

    private String register(String name) throws Exception {
        String email = name.equals("erin") ? "erin@test.local" : name + "-" + UUID.randomUUID() + "@test.local";
        String body = """
                {"fullName":"%s","email":"%s","password":"password123"}""".formatted(name, email);
        return postJson("/api/auth/register", body, null, 201).get("token").asText();
    }

    private Instant firstFreeSlot() throws Exception {
        String res = mvc.perform(get("/api/availability")
                        .param("serviceId", "1").param("staffId", "1").param("date", nextMonday.toString()))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return Instant.parse(json.readTree(res).get("slots").get(0).get("start").asText());
    }

    private String bookingBody(Instant start) {
        return """
                {"serviceId":1,"staffId":1,"startTime":"%s"}""".formatted(start);
    }

    private JsonNode postJson(String url, String body, String token, int expectedStatus) throws Exception {
        var req = post(url).contentType(MediaType.APPLICATION_JSON).content(body);
        if (token != null) {
            req.header("Authorization", "Bearer " + token);
        }
        String res = mvc.perform(req).andExpect(status().is(expectedStatus))
                .andReturn().getResponse().getContentAsString();
        return json.readTree(res);
    }
}

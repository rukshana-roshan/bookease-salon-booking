package com.bookease.backend.booking;

import com.bookease.backend.booking.SlotCalculator.Slot;
import com.bookease.backend.booking.SlotCalculator.TakenRange;
import org.junit.jupiter.api.Test;

import java.time.*;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class SlotCalculatorTest {

    private static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");
    private static final LocalDate DAY = LocalDate.of(2030, 1, 7); // a Monday, far in the future
    private static final Instant LONG_AGO = Instant.parse("2020-01-01T00:00:00Z");

    private static Instant at(int hour, int minute) {
        return ZonedDateTime.of(DAY, LocalTime.of(hour, minute), COLOMBO).toInstant();
    }

    private static List<Slot> slots(int duration, List<TakenRange> taken, Instant now) {
        return SlotCalculator.availableSlots(DAY, LocalTime.of(9, 0), LocalTime.of(12, 0),
                COLOMBO, duration, 30, taken, now);
    }

    @Test
    void emptyDayOffersEveryIntervalWhereServiceFits() {
        List<Slot> result = slots(60, List.of(), LONG_AGO);

        // 9:00, 9:30, 10:00, 10:30, 11:00 (11:30 + 60 min would end after 12:00)
        assertThat(result).extracting(Slot::start)
                .containsExactly(at(9, 0), at(9, 30), at(10, 0), at(10, 30), at(11, 0));
        assertThat(result.getFirst().end()).isEqualTo(at(10, 0));
    }

    @Test
    void slotsOverlappingAnExistingBookingAreRemoved() {
        var taken = List.of(new TakenRange(at(10, 0), at(10, 30)));

        List<Slot> result = slots(30, taken, LONG_AGO);

        assertThat(result).extracting(Slot::start)
                .containsExactly(at(9, 0), at(9, 30), at(10, 30), at(11, 0), at(11, 30));
    }

    @Test
    void longServiceCannotStartIfItWouldRunIntoABooking() {
        var taken = List.of(new TakenRange(at(10, 0), at(10, 30)));

        List<Slot> result = slots(60, taken, LONG_AGO);

        // 9:30 would end at 10:30 and clash; 10:00 starts inside the booking.
        assertThat(result).extracting(Slot::start).containsExactly(at(9, 0), at(10, 30), at(11, 0));
    }

    @Test
    void backToBackBookingsAreAllowed() {
        // A booking ending at 10:00 does not block a slot starting at 10:00.
        var taken = List.of(new TakenRange(at(9, 0), at(10, 0)));

        assertThat(slots(30, taken, LONG_AGO)).extracting(Slot::start).contains(at(10, 0));
    }

    @Test
    void pastSlotsAreNotOffered() {
        Instant now = at(10, 15);

        assertThat(slots(30, List.of(), now)).extracting(Slot::start)
                .containsExactly(at(10, 30), at(11, 0), at(11, 30));
    }

    @Test
    void serviceLongerThanTheWorkingDayGivesNoSlots() {
        assertThat(slots(240, List.of(), LONG_AGO)).isEmpty();
    }
}

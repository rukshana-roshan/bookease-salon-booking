package com.bookease.backend.booking;

import java.time.*;
import java.util.ArrayList;
import java.util.List;

/**
 * Pure availability logic with no database or Spring dependencies, so it is easy to unit test.
 *
 * Given one day of working hours, the service length and the bookings already taken,
 * it returns every start time (every {@code intervalMinutes}) where the whole service fits
 * inside working hours, does not overlap an existing booking, and is not in the past.
 */
public final class SlotCalculator {

    private SlotCalculator() {}

    public record Slot(Instant start, Instant end) {}

    public record TakenRange(Instant start, Instant end) {}

    public static List<Slot> availableSlots(LocalDate date,
                                            LocalTime workStart,
                                            LocalTime workEnd,
                                            ZoneId zone,
                                            int durationMinutes,
                                            int intervalMinutes,
                                            List<TakenRange> taken,
                                            Instant now) {
        if (durationMinutes <= 0 || intervalMinutes <= 0) {
            throw new IllegalArgumentException("duration and interval must be positive");
        }
        List<Slot> slots = new ArrayList<>();
        ZonedDateTime dayEnd = ZonedDateTime.of(date, workEnd, zone);
        ZonedDateTime cursor = ZonedDateTime.of(date, workStart, zone);
        Duration length = Duration.ofMinutes(durationMinutes);

        while (!cursor.plus(length).isAfter(dayEnd)) {
            Instant start = cursor.toInstant();
            Instant end = start.plus(length);
            if (start.isAfter(now) && !overlapsAny(start, end, taken)) {
                slots.add(new Slot(start, end));
            }
            cursor = cursor.plusMinutes(intervalMinutes);
        }
        return slots;
    }

    /** Two half-open ranges [a1, a2) and [b1, b2) overlap when a1 < b2 and b1 < a2. */
    static boolean overlapsAny(Instant start, Instant end, List<TakenRange> taken) {
        for (TakenRange t : taken) {
            if (start.isBefore(t.end()) && t.start().isBefore(end)) {
                return true;
            }
        }
        return false;
    }
}

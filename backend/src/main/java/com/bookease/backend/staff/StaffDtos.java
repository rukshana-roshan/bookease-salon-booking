package com.bookease.backend.staff;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.LocalTime;
import java.util.List;

public final class StaffDtos {

    private StaffDtos() {}

    public record StaffRequest(
            @NotBlank @Size(max = 120) String name,
            @Size(max = 120) String title,
            Boolean active
    ) {}

    public record StaffResponse(Long id, String name, String title, boolean active) {
        public static StaffResponse from(Staff s) {
            return new StaffResponse(s.getId(), s.getName(), s.getTitle(), s.isActive());
        }
    }

    public record DayHours(
            @NotNull @Min(1) @Max(7) Integer dayOfWeek,
            @NotNull LocalTime startTime,
            @NotNull LocalTime endTime
    ) {
        public static DayHours from(WorkingHours w) {
            return new DayHours(w.getDayOfWeek(), w.getStartTime(), w.getEndTime());
        }
    }

    /** Replaces the whole weekly schedule. Days not listed are days off. */
    public record WeeklyHoursRequest(@NotNull @Size(max = 7) List<@Valid DayHours> days) {}
}

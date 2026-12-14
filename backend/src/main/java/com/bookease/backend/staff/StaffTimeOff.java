package com.bookease.backend.staff;

import jakarta.persistence.*;

import java.time.Instant;
import java.time.LocalDate;

/** A day a staff member is away. No booking slots are offered for them on this date. */
@Entity
@Table(name = "staff_time_off")
public class StaffTimeOff {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "staff_id", nullable = false)
    private Long staffId;

    @Column(name = "off_date", nullable = false)
    private LocalDate offDate;

    @Column(length = 200)
    private String reason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    protected StaffTimeOff() {}

    public StaffTimeOff(Long staffId, LocalDate offDate, String reason) {
        this.staffId = staffId;
        this.offDate = offDate;
        this.reason = reason;
    }

    public Long getId() { return id; }
    public Long getStaffId() { return staffId; }
    public LocalDate getOffDate() { return offDate; }
    public String getReason() { return reason; }
}

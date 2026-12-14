package com.bookease.backend.staff;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface StaffTimeOffRepository extends JpaRepository<StaffTimeOff, Long> {

    boolean existsByStaffIdAndOffDate(Long staffId, LocalDate offDate);

    List<StaffTimeOff> findByStaffIdAndOffDateGreaterThanEqualOrderByOffDateAsc(Long staffId, LocalDate from);
}

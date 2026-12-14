package com.bookease.backend.staff;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface WorkingHoursRepository extends JpaRepository<WorkingHours, Long> {

    List<WorkingHours> findByStaffIdOrderByDayOfWeekAsc(Long staffId);

    Optional<WorkingHours> findByStaffIdAndDayOfWeek(Long staffId, Integer dayOfWeek);

    /**
     * Bulk delete runs immediately. A derived deleteBy... would be queued, and Hibernate
     * flushes inserts before deletes, which would break the (staff_id, day_of_week) unique key.
     */
    @Modifying
    @Query("delete from WorkingHours w where w.staffId = :staffId")
    void deleteAllForStaff(@Param("staffId") Long staffId);
}

package com.bookease.backend.booking;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    /**
     * Active bookings for one staff member that overlap the window [from, to).
     * excludeId lets a booking being rescheduled ignore itself (pass -1 for none).
     */
    @Query("""
            select b from Booking b
            where b.staff.id = :staffId
              and b.status <> com.bookease.backend.booking.BookingStatus.CANCELLED
              and b.startTime < :to
              and b.endTime > :from
              and b.id <> :excludeId
            """)
    List<Booking> findActiveOverlapping(@Param("staffId") Long staffId,
                                        @Param("from") Instant from,
                                        @Param("to") Instant to,
                                        @Param("excludeId") long excludeId);

    boolean existsByStaff_Id(Long staffId);

    boolean existsByService_Id(Long serviceId);

    boolean existsByCustomer_Id(Long customerId);

    /** Per customer: number of bookings, latest visit, and total paid for completed visits. */
    @Query("""
            select b.customer.id, count(b), max(b.startTime),
                   sum(case when b.status = com.bookease.backend.booking.BookingStatus.COMPLETED then b.price else null end)
            from Booking b
            group by b.customer.id
            """)
    List<Object[]> customerStats();

    // "join fetch" loads the related rows in the same query, avoiding the N+1 query problem.
    @Query("""
            select b from Booking b
            join fetch b.service join fetch b.staff join fetch b.customer
            where b.customer.id = :customerId
            order by b.startTime desc
            """)
    List<Booking> findForCustomer(@Param("customerId") Long customerId);

    @Query("""
            select b from Booking b
            join fetch b.service join fetch b.staff join fetch b.customer
            where b.startTime >= :from and b.startTime < :to
            order by b.startTime asc
            """)
    List<Booking> findInRange(@Param("from") Instant from, @Param("to") Instant to);

    @Query("""
            select b from Booking b
            join fetch b.service join fetch b.staff join fetch b.customer
            where b.id = :id
            """)
    Optional<Booking> findDetailed(@Param("id") Long id);
}

package com.bookease.backend.staff;

import com.bookease.backend.common.BadRequestException;
import com.bookease.backend.common.NotFoundException;
import com.bookease.backend.security.AuthenticatedUser;
import com.bookease.backend.staff.StaffDtos.DayHours;
import com.bookease.backend.staff.StaffDtos.StaffRequest;
import com.bookease.backend.staff.StaffDtos.StaffResponse;
import com.bookease.backend.staff.StaffDtos.WeeklyHoursRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/staff")
public class StaffController {

    private final StaffRepository staffRepo;
    private final WorkingHoursRepository hoursRepo;

    public StaffController(StaffRepository staffRepo, WorkingHoursRepository hoursRepo) {
        this.staffRepo = staffRepo;
        this.hoursRepo = hoursRepo;
    }

    @GetMapping
    public List<StaffResponse> list(@RequestParam(defaultValue = "false") boolean all,
                                    @AuthenticationPrincipal AuthenticatedUser user) {
        boolean showAll = all && user != null && user.isAdmin();
        var staff = showAll ? staffRepo.findAllByOrderByNameAsc() : staffRepo.findByActiveTrueOrderByNameAsc();
        return staff.stream().map(StaffResponse::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public StaffResponse create(@Valid @RequestBody StaffRequest req) {
        Staff s = new Staff();
        apply(s, req);
        return StaffResponse.from(staffRepo.save(s));
    }

    @PutMapping("/{id}")
    @Transactional
    public StaffResponse update(@PathVariable Long id, @Valid @RequestBody StaffRequest req) {
        Staff s = find(id);
        apply(s, req);
        return StaffResponse.from(s);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deactivate(@PathVariable Long id) {
        find(id).setActive(false);
    }

    @GetMapping("/{id}/hours")
    public List<DayHours> hours(@PathVariable Long id) {
        find(id);
        return hoursRepo.findByStaffIdOrderByDayOfWeekAsc(id).stream().map(DayHours::from).toList();
    }

    @PutMapping("/{id}/hours")
    @Transactional
    public List<DayHours> replaceHours(@PathVariable Long id, @Valid @RequestBody WeeklyHoursRequest req) {
        find(id);
        Set<Integer> seen = new HashSet<>();
        for (DayHours d : req.days()) {
            if (!d.endTime().isAfter(d.startTime())) {
                throw new BadRequestException("End time must be after start time (day " + d.dayOfWeek() + ")");
            }
            if (!seen.add(d.dayOfWeek())) {
                throw new BadRequestException("Day " + d.dayOfWeek() + " is listed more than once");
            }
        }
        hoursRepo.deleteAllForStaff(id);
        var saved = hoursRepo.saveAll(req.days().stream()
                .map(d -> new WorkingHours(id, d.dayOfWeek(), d.startTime(), d.endTime()))
                .toList());
        return saved.stream().map(DayHours::from).toList();
    }

    private Staff find(Long id) {
        return staffRepo.findById(id).orElseThrow(() -> new NotFoundException("Staff member not found"));
    }

    private static void apply(Staff s, StaffRequest req) {
        s.setName(req.name().trim());
        s.setTitle(req.title());
        if (req.active() != null) {
            s.setActive(req.active());
        }
    }
}

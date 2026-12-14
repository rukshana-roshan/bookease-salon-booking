package com.bookease.backend.offering;

import com.bookease.backend.common.NotFoundException;
import com.bookease.backend.offering.ServiceOfferingDtos.ServiceRequest;
import com.bookease.backend.offering.ServiceOfferingDtos.ServiceResponse;
import com.bookease.backend.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/services")
public class ServiceOfferingController {

    private final ServiceOfferingRepository repo;

    public ServiceOfferingController(ServiceOfferingRepository repo) {
        this.repo = repo;
    }

    /** Customers see active services only; admins can ask for everything with ?all=true. */
    @GetMapping
    public List<ServiceResponse> list(@RequestParam(defaultValue = "false") boolean all,
                                      @AuthenticationPrincipal AuthenticatedUser user) {
        boolean showAll = all && user != null && user.isAdmin();
        var services = showAll ? repo.findAllByOrderByNameAsc() : repo.findByActiveTrueOrderByNameAsc();
        return services.stream().map(ServiceResponse::from).toList();
    }

    @GetMapping("/{id}")
    public ServiceResponse get(@PathVariable Long id) {
        return ServiceResponse.from(find(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public ServiceResponse create(@Valid @RequestBody ServiceRequest req) {
        ServiceOffering s = new ServiceOffering();
        apply(s, req);
        return ServiceResponse.from(repo.save(s));
    }

    @PutMapping("/{id}")
    @Transactional
    public ServiceResponse update(@PathVariable Long id, @Valid @RequestBody ServiceRequest req) {
        ServiceOffering s = find(id);
        apply(s, req);
        return ServiceResponse.from(s);
    }

    /**
     * Soft delete: old bookings still point at this service, so we hide it instead of removing it.
     */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deactivate(@PathVariable Long id) {
        find(id).setActive(false);
    }

    private ServiceOffering find(Long id) {
        return repo.findById(id).orElseThrow(() -> new NotFoundException("Service not found"));
    }

    private static void apply(ServiceOffering s, ServiceRequest req) {
        s.setName(req.name().trim());
        s.setDescription(req.description());
        s.setDurationMinutes(req.durationMinutes());
        s.setPrice(req.price());
        if (req.active() != null) {
            s.setActive(req.active());
        }
    }
}

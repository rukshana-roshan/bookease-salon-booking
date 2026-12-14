package com.bookease.backend.customer;

import com.bookease.backend.customer.CustomerDtos.CustomerDetail;
import com.bookease.backend.customer.CustomerDtos.CustomerRequest;
import com.bookease.backend.customer.CustomerDtos.CustomerSummary;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Protected by SecurityConfig: everything under /api/admin/** needs ROLE_ADMIN. */
@RestController
@RequestMapping("/api/admin/customers")
public class CustomerController {

    private final CustomerService customers;

    public CustomerController(CustomerService customers) {
        this.customers = customers;
    }

    @GetMapping
    public List<CustomerSummary> list(@RequestParam(required = false) String q) {
        return customers.list(q);
    }

    @GetMapping("/{id}")
    public CustomerDetail get(@PathVariable Long id) {
        return customers.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CustomerSummary create(@Valid @RequestBody CustomerRequest req) {
        return customers.create(req);
    }

    @PutMapping("/{id}")
    public CustomerSummary update(@PathVariable Long id, @Valid @RequestBody CustomerRequest req) {
        return customers.update(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        customers.delete(id);
    }
}

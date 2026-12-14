package com.bookease.backend.offering;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ServiceOfferingRepository extends JpaRepository<ServiceOffering, Long> {

    List<ServiceOffering> findByActiveTrueOrderByNameAsc();

    List<ServiceOffering> findAllByOrderByNameAsc();
}

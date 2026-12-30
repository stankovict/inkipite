package com.inkipite.chronicle;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface EraRepository extends JpaRepository<Era, UUID> {

    List<Era> findByProjectIdOrderByPositionAsc(UUID projectId);
}

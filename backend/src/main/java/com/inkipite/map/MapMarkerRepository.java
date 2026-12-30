package com.inkipite.map;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface MapMarkerRepository extends JpaRepository<MapMarker, UUID> {

    List<MapMarker> findByProjectIdOrderByCreatedAtAsc(UUID projectId);
}

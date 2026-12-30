package com.inkipite.chronicle;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface ChronicleEventRepository extends JpaRepository<ChronicleEvent, UUID> {

    List<ChronicleEvent> findByProjectId(UUID projectId);

    @Query("select e from ChronicleEvent e where :entityId member of e.entityIds")
    List<ChronicleEvent> findByEntity(@Param("entityId") UUID entityId);

    long countByProjectId(UUID projectId);
}

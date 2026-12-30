package com.inkipite.world;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface EntityImageRepository extends JpaRepository<EntityImage, UUID> {

    List<EntityImage> findByEntityIdOrderBySortOrderAsc(UUID entityId);

    List<EntityImage> findByEntityIdInOrderBySortOrderAsc(Collection<UUID> entityIds);

    @Query("select coalesce(max(i.sortOrder), 0) from EntityImage i where i.entityId = :entityId")
    int findMaxSortOrder(@Param("entityId") UUID entityId);
}

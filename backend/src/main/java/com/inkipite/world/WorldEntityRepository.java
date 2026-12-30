package com.inkipite.world;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface WorldEntityRepository extends JpaRepository<WorldEntity, UUID> {

    List<WorldEntity> findByProjectIdOrderByNameAsc(UUID projectId);

    List<WorldEntity> findByProjectIdAndTypeInOrderByNameAsc(UUID projectId, Collection<EntityType> types);

    @Query("select e.type, count(e) from WorldEntity e where e.projectId = :projectId group by e.type")
    List<Object[]> countByType(@Param("projectId") UUID projectId);
}

package com.inkipite.relation;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface RelationshipRepository extends JpaRepository<Relationship, UUID> {

    List<Relationship> findBySourceIdOrTargetIdOrderByCreatedAtAsc(UUID sourceId, UUID targetId);

    List<Relationship> findByProjectIdOrderByCreatedAtAsc(UUID projectId);
}

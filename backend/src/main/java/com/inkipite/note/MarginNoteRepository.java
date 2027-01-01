package com.inkipite.note;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface MarginNoteRepository extends JpaRepository<MarginNote, UUID> {

    List<MarginNote> findByEntityIdOrderByCreatedAtAsc(UUID entityId);

    List<MarginNote> findByProjectIdAndEntityIdIsNullOrderByCreatedAtAsc(UUID projectId);

    List<MarginNote> findByProjectIdOrderByCreatedAtAsc(UUID projectId);
}

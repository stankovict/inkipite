package com.inkipite.web;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface WebPinRepository extends JpaRepository<WebPin, UUID> {

    List<WebPin> findByProjectId(UUID projectId);

    // cleared after, so the pins written next are new rows and not stale copies of the deleted ones
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from WebPin p where p.projectId = :projectId")
    void deleteByProjectId(UUID projectId);
}

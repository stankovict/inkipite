package com.inkipite.map;

import com.inkipite.project.ProjectRepository;
import com.inkipite.shared.exception.BadRequestException;
import com.inkipite.shared.exception.NotFoundException;
import com.inkipite.world.WorldEntity;
import com.inkipite.world.WorldEntityRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class MapMarkerService {

    private final MapMarkerRepository repository;
    private final WorldEntityRepository entityRepository;
    private final ProjectRepository projectRepository;

    public MapMarkerService(MapMarkerRepository repository,
                            WorldEntityRepository entityRepository,
                            ProjectRepository projectRepository) {
        this.repository = repository;
        this.entityRepository = entityRepository;
        this.projectRepository = projectRepository;
    }

    public List<MarkerDto> forBook(UUID projectId) {
        if (!projectRepository.existsById(projectId)) {
            throw new NotFoundException("Project not found: " + projectId);
        }
        Map<UUID, WorldEntity> entities = entityRepository.findByProjectIdOrderByNameAsc(projectId).stream()
                .collect(Collectors.toMap(WorldEntity::getId, Function.identity()));
        return repository.findByProjectIdOrderByCreatedAtAsc(projectId).stream()
                .filter(m -> entities.containsKey(m.getEntityId()))
                .map(m -> toDto(m, entities.get(m.getEntityId())))
                .toList();
    }

    @Transactional
    public MarkerDto create(UUID projectId, MarkerRequest request) {
        if (request.entityId() == null) {
            throw new BadRequestException("Choose an entry for the mark");
        }
        WorldEntity entity = entityRepository.findById(request.entityId())
                .orElseThrow(() -> new NotFoundException("Entity not found: " + request.entityId()));
        if (!entity.getProjectId().equals(projectId)) {
            throw new BadRequestException("The entry belongs to another book");
        }
        MapMarker marker = repository.save(new MapMarker(projectId, entity.getId(), request.x(), request.y()));
        return toDto(marker, entity);
    }

    @Transactional
    public MarkerDto move(UUID id, MarkerRequest request) {
        MapMarker marker = getMarker(id);
        marker.moveTo(request.x(), request.y());
        WorldEntity entity = entityRepository.findById(marker.getEntityId())
                .orElseThrow(() -> new NotFoundException("Entity not found: " + marker.getEntityId()));
        return toDto(repository.saveAndFlush(marker), entity);
    }

    @Transactional
    public void delete(UUID id) {
        repository.delete(getMarker(id));
    }

    private MapMarker getMarker(UUID id) {
        return repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Marker not found: " + id));
    }

    private static MarkerDto toDto(MapMarker m, WorldEntity e) {
        return new MarkerDto(m.getId(), e.getId(), e.getName(), e.getType(), m.getX(), m.getY());
    }
}

package com.inklite.world;

import com.inklite.project.ProjectRepository;
import com.inklite.shared.exception.NotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class WorldEntityService {

    private final WorldEntityRepository repository;
    private final ProjectRepository projectRepository;

    public WorldEntityService(WorldEntityRepository repository, ProjectRepository projectRepository) {
        this.repository = repository;
        this.projectRepository = projectRepository;
    }

    public List<WorldEntitySummary> findAll(UUID projectId, List<EntityType> types) {
        requireProject(projectId);
        List<WorldEntity> entities = (types == null || types.isEmpty())
                ? repository.findByProjectIdOrderByNameAsc(projectId)
                : repository.findByProjectIdAndTypeInOrderByNameAsc(projectId, types);
        return entities.stream().map(WorldEntitySummary::from).toList();
    }

    public Map<EntityType, Long> countByType(UUID projectId) {
        requireProject(projectId);
        Map<EntityType, Long> counts = new EnumMap<>(EntityType.class);
        for (EntityType type : EntityType.values()) {
            counts.put(type, 0L);
        }
        for (Object[] row : repository.countByType(projectId)) {
            counts.put((EntityType) row[0], (Long) row[1]);
        }
        return counts;
    }

    public WorldEntityResponse findById(UUID id) {
        return WorldEntityResponse.from(getEntity(id));
    }

    @Transactional
    public WorldEntityResponse create(UUID projectId, WorldEntityRequest request) {
        requireProject(projectId);
        WorldEntity entity = new WorldEntity(projectId, request.type());
        apply(entity, request);
        return WorldEntityResponse.from(repository.save(entity));
    }

    @Transactional
    public WorldEntityResponse update(UUID id, WorldEntityRequest request) {
        WorldEntity entity = getEntity(id);
        apply(entity, request);
        return WorldEntityResponse.from(repository.saveAndFlush(entity));
    }

    @Transactional
    public void delete(UUID id) {
        repository.delete(getEntity(id));
    }

    private void apply(WorldEntity entity, WorldEntityRequest request) {
        List<EntityAttribute> attributes = request.attributes() == null
                ? List.of()
                : request.attributes().stream().map(AttributeDto::toAttribute).toList();
        entity.update(
                request.name().trim(),
                blankToNull(request.epithet()),
                blankToNull(request.content()),
                attributes
        );
    }

    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text.trim();
    }

    private void requireProject(UUID projectId) {
        if (!projectRepository.existsById(projectId)) {
            throw new NotFoundException("Project not found: " + projectId);
        }
    }

    private WorldEntity getEntity(UUID id) {
        return repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Entity not found: " + id));
    }
}

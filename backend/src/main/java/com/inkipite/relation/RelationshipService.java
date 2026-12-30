package com.inkipite.relation;

import com.inkipite.project.ProjectRepository;
import com.inkipite.shared.exception.BadRequestException;
import com.inkipite.shared.exception.NotFoundException;
import com.inkipite.world.WorldEntity;
import com.inkipite.world.WorldEntityRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class RelationshipService {

    private final RelationshipRepository repository;
    private final WorldEntityRepository entityRepository;
    private final ProjectRepository projectRepository;

    public RelationshipService(RelationshipRepository repository,
                               WorldEntityRepository entityRepository,
                               ProjectRepository projectRepository) {
        this.repository = repository;
        this.entityRepository = entityRepository;
        this.projectRepository = projectRepository;
    }

    /** every link of one entry, whichever side it was written from */
    public List<RelationView> forEntity(UUID entityId) {
        getEntity(entityId);
        List<Relationship> links = repository.findBySourceIdOrTargetIdOrderByCreatedAtAsc(entityId, entityId).stream()
                // a one-way link stays hidden on the entry it points to
                .filter(link -> link.getSourceId().equals(entityId) || !link.isOneWay())
                .toList();
        Map<UUID, WorldEntity> others = load(links);
        return links.stream()
                .map(link -> {
                    boolean outgoing = link.getSourceId().equals(entityId);
                    WorldEntity other = others.get(outgoing ? link.getTargetId() : link.getSourceId());
                    return new RelationView(
                            link.getId(),
                            outgoing ? link.getLabel() : link.getInverseLabel(),
                            other.getId(),
                            other.getName(),
                            other.getType(),
                            link.getNote(),
                            outgoing,
                            link.isOneWay());
                })
                .toList();
    }

    /** every link in a book, sorted by the name of the entry it starts from */
    public List<BookRelation> forProject(UUID projectId) {
        if (!projectRepository.existsById(projectId)) {
            throw new NotFoundException("Project not found: " + projectId);
        }
        List<Relationship> links = repository.findByProjectIdOrderByCreatedAtAsc(projectId);
        Map<UUID, WorldEntity> entities = load(links);
        return links.stream()
                .map(link -> {
                    WorldEntity source = entities.get(link.getSourceId());
                    WorldEntity target = entities.get(link.getTargetId());
                    return new BookRelation(
                            link.getId(),
                            source.getId(), source.getName(), source.getType(),
                            link.getLabel(), link.getInverseLabel(),
                            target.getId(), target.getName(), target.getType(),
                            link.getNote(),
                            link.isOneWay());
                })
                .sorted(Comparator.comparing(BookRelation::sourceName, String.CASE_INSENSITIVE_ORDER)
                        .thenComparing(BookRelation::targetName, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    @Transactional
    public List<RelationView> create(UUID sourceId, RelationRequest request) {
        WorldEntity source = getEntity(sourceId);
        WorldEntity target = getEntity(request.targetId());
        if (source.getId().equals(target.getId())) {
            throw new BadRequestException("An entry cannot be linked to itself");
        }
        if (!source.getProjectId().equals(target.getProjectId())) {
            throw new BadRequestException("Both entries must be in the same book");
        }
        String inverse = request.inverseLabel() == null || request.inverseLabel().isBlank()
                ? request.label().trim()
                : request.inverseLabel().trim();
        repository.save(new Relationship(
                source.getProjectId(), source.getId(), target.getId(),
                request.kind().trim(), request.label().trim(), inverse,
                request.note() == null || request.note().isBlank() ? null : request.note().trim(),
                request.isOneWay()));
        return forEntity(sourceId);
    }

    @Transactional
    public void delete(UUID id) {
        Relationship link = repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Relationship not found: " + id));
        repository.delete(link);
    }

    private Map<UUID, WorldEntity> load(List<Relationship> links) {
        Set<UUID> ids = new HashSet<>();
        for (Relationship link : links) {
            ids.add(link.getSourceId());
            ids.add(link.getTargetId());
        }
        return entityRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(WorldEntity::getId, Function.identity()));
    }

    private WorldEntity getEntity(UUID id) {
        return entityRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Entity not found: " + id));
    }
}

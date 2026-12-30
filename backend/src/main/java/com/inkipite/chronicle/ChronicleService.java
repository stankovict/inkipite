package com.inkipite.chronicle;

import com.inkipite.project.ProjectRepository;
import com.inkipite.shared.exception.BadRequestException;
import com.inkipite.shared.exception.NotFoundException;
import com.inkipite.world.WorldEntity;
import com.inkipite.world.WorldEntityRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class ChronicleService {

    private final EraRepository eraRepository;
    private final ChronicleEventRepository eventRepository;
    private final WorldEntityRepository entityRepository;
    private final ProjectRepository projectRepository;

    public ChronicleService(EraRepository eraRepository,
                            ChronicleEventRepository eventRepository,
                            WorldEntityRepository entityRepository,
                            ProjectRepository projectRepository) {
        this.eraRepository = eraRepository;
        this.eventRepository = eventRepository;
        this.entityRepository = entityRepository;
        this.projectRepository = projectRepository;
    }

    // ---- eras

    public List<EraDto> eras(UUID projectId) {
        requireProject(projectId);
        return eraRepository.findByProjectIdOrderByPositionAsc(projectId).stream().map(EraDto::from).toList();
    }

    @Transactional
    public EraDto addEra(UUID projectId, EraRequest request) {
        requireProject(projectId);
        int next = eraRepository.findByProjectIdOrderByPositionAsc(projectId).stream()
                .mapToInt(Era::getPosition).max().orElse(-1) + 1;
        return EraDto.from(eraRepository.save(new Era(projectId, request.name().trim(), next, request.countsDown())));
    }

    @Transactional
    public EraDto updateEra(UUID id, EraRequest request) {
        Era era = getEra(id);
        era.update(request.name().trim(), request.countsDown());
        return EraDto.from(eraRepository.saveAndFlush(era));
    }

    @Transactional
    public List<EraDto> reorderEras(UUID projectId, List<UUID> ids) {
        requireProject(projectId);
        List<Era> eras = eraRepository.findByProjectIdOrderByPositionAsc(projectId);
        Set<UUID> known = eras.stream().map(Era::getId).collect(Collectors.toSet());
        if (ids.size() != eras.size() || !known.equals(new HashSet<>(ids))) {
            throw new BadRequestException("The new order must list every era of the book once");
        }
        Map<UUID, Era> byId = eras.stream().collect(Collectors.toMap(Era::getId, Function.identity()));
        for (int i = 0; i < ids.size(); i++) {
            byId.get(ids.get(i)).moveTo(i);
        }
        eraRepository.saveAllAndFlush(eras);
        return eras(projectId);
    }

    /** events of a removed era stay in the chronicle, without an era */
    @Transactional
    public void deleteEra(UUID id) {
        eraRepository.delete(getEra(id));
    }

    // ---- events

    /** the whole chronicle in order: by era, then year (backwards in eras that count down) */
    public List<EventDto> events(UUID projectId) {
        requireProject(projectId);
        return toSortedDtos(projectId, eventRepository.findByProjectId(projectId));
    }

    public List<EventDto> eventsOfEntity(UUID entityId) {
        WorldEntity entity = entityRepository.findById(entityId)
                .orElseThrow(() -> new NotFoundException("Entity not found: " + entityId));
        return toSortedDtos(entity.getProjectId(), eventRepository.findByEntity(entityId));
    }

    public long countEvents(UUID projectId) {
        requireProject(projectId);
        return eventRepository.countByProjectId(projectId);
    }

    @Transactional
    public EventDto addEvent(UUID projectId, EventRequest request) {
        requireProject(projectId);
        ChronicleEvent event = new ChronicleEvent(projectId);
        apply(event, request);
        eventRepository.save(event);
        return toDto(event, erasOf(projectId), entitiesOf(projectId));
    }

    @Transactional
    public EventDto updateEvent(UUID id, EventRequest request) {
        ChronicleEvent event = getEvent(id);
        apply(event, request);
        eventRepository.saveAndFlush(event);
        return toDto(event, erasOf(event.getProjectId()), entitiesOf(event.getProjectId()));
    }

    @Transactional
    public void deleteEvent(UUID id) {
        eventRepository.delete(getEvent(id));
    }

    private void apply(ChronicleEvent event, EventRequest request) {
        UUID projectId = event.getProjectId();
        if (request.eraId() != null) {
            Era era = getEra(request.eraId());
            if (!era.getProjectId().equals(projectId)) {
                throw new BadRequestException("The era belongs to another book");
            }
        }
        Set<UUID> entityIds = new LinkedHashSet<>(request.entityIds() == null ? List.of() : request.entityIds());
        if (!entityIds.isEmpty()) {
            Set<UUID> ofBook = entitiesOf(projectId).keySet();
            if (!ofBook.containsAll(entityIds)) {
                throw new BadRequestException("Some entries belong to another book or do not exist");
            }
        }
        String description = request.description() == null || request.description().isBlank()
                ? null : request.description().trim();
        event.update(request.eraId(), request.year(), request.title().trim(), description, entityIds);
    }

    private List<EventDto> toSortedDtos(UUID projectId, List<ChronicleEvent> events) {
        Map<UUID, Era> eras = erasOf(projectId);
        Map<UUID, WorldEntity> entities = entitiesOf(projectId);
        Comparator<ChronicleEvent> order = Comparator
                .comparingInt((ChronicleEvent e) -> e.getEraId() == null ? Integer.MAX_VALUE : eras.get(e.getEraId()).getPosition())
                .thenComparingInt(e -> e.getYear() == null ? Integer.MAX_VALUE : signedYear(e, eras))
                .thenComparing(ChronicleEvent::getCreatedAt);
        return events.stream().sorted(order).map(e -> toDto(e, eras, entities)).toList();
    }

    /** in an era that counts down, 300 comes before 20, so we sort on -year */
    private static int signedYear(ChronicleEvent e, Map<UUID, Era> eras) {
        Era era = e.getEraId() == null ? null : eras.get(e.getEraId());
        return era != null && era.isCountsDown() ? -e.getYear() : e.getYear();
    }

    private static EventDto toDto(ChronicleEvent e, Map<UUID, Era> eras, Map<UUID, WorldEntity> entities) {
        Era era = e.getEraId() == null ? null : eras.get(e.getEraId());
        List<EventDto.Participant> who = e.getEntityIds().stream()
                .map(entities::get)
                .filter(Objects::nonNull)
                .sorted(Comparator.comparing(WorldEntity::getName, String.CASE_INSENSITIVE_ORDER))
                .map(w -> new EventDto.Participant(w.getId(), w.getName(), w.getType()))
                .toList();
        return new EventDto(e.getId(), e.getEraId(), era == null ? null : era.getName(),
                e.getYear(), e.getTitle(), e.getDescription(), who);
    }

    private Map<UUID, Era> erasOf(UUID projectId) {
        return eraRepository.findByProjectIdOrderByPositionAsc(projectId).stream()
                .collect(Collectors.toMap(Era::getId, Function.identity()));
    }

    private Map<UUID, WorldEntity> entitiesOf(UUID projectId) {
        return entityRepository.findByProjectIdOrderByNameAsc(projectId).stream()
                .collect(Collectors.toMap(WorldEntity::getId, Function.identity()));
    }

    private void requireProject(UUID id) {
        if (!projectRepository.existsById(id)) {
            throw new NotFoundException("Project not found: " + id);
        }
    }

    private Era getEra(UUID id) {
        return eraRepository.findById(id).orElseThrow(() -> new NotFoundException("Era not found: " + id));
    }

    private ChronicleEvent getEvent(UUID id) {
        return eventRepository.findById(id).orElseThrow(() -> new NotFoundException("Event not found: " + id));
    }
}

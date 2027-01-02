package com.inkipite.world;

import com.inkipite.project.ProjectRepository;
import com.inkipite.project.StoredImage;
import com.inkipite.shared.exception.BadRequestException;
import com.inkipite.shared.exception.NotFoundException;
import com.inkipite.shared.media.MediaStorage;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.text.Collator;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class WorldEntityService {

    /** the same limit as CaptionRequest and the caption column */
    private static final int MAX_CAPTION = 300;

    /**
     * Names in the order of the Serbian alphabet, small and capital letters alike: the database
     * puts every capital before every small letter ("Bata" before "aaaa") and č after z.
     * Collator.compare is synchronized, so one shared instance is safe.
     */
    private static final Comparator<String> NAME_ORDER = nameOrder();

    static Comparator<String> nameOrder() {
        Collator collator = Collator.getInstance(Locale.forLanguageTag("sr-Latn"));
        // SECONDARY: letters with and without marks differ (c, č, ć), capital and small do not
        collator.setStrength(Collator.SECONDARY);
        return collator::compare;
    }

    private final WorldEntityRepository repository;
    private final EntityImageRepository imageRepository;
    private final ProjectRepository projectRepository;
    private final MediaStorage mediaStorage;

    public WorldEntityService(WorldEntityRepository repository,
                              EntityImageRepository imageRepository,
                              ProjectRepository projectRepository,
                              MediaStorage mediaStorage) {
        this.repository = repository;
        this.imageRepository = imageRepository;
        this.projectRepository = projectRepository;
        this.mediaStorage = mediaStorage;
    }

    // ---------- entities ----------

    public List<WorldEntitySummary> findAll(UUID projectId, List<EntityType> types) {
        requireProject(projectId);
        List<WorldEntity> entities = (types == null || types.isEmpty())
                ? repository.findByProjectIdOrderByNameAsc(projectId)
                : repository.findByProjectIdAndTypeInOrderByNameAsc(projectId, types);
        return entities.stream()
                .sorted(Comparator.comparing(WorldEntity::getName, NAME_ORDER))
                .map(WorldEntitySummary::from)
                .toList();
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

    /**
     * Every entry of a book with its facts and pictures, in one answer. The printed book needs them
     * all; asking for each entry separately meant hundreds of requests for a big book.
     */
    public List<WorldEntityResponse> findAllFull(UUID projectId) {
        requireProject(projectId);
        List<WorldEntity> entities = repository.findByProjectIdOrderByNameAsc(projectId);
        if (entities.isEmpty()) {
            return List.of();
        }
        Map<UUID, List<EntityImage>> imagesByEntity = imageRepository
                .findByEntityIdInOrderBySortOrderAsc(entities.stream().map(WorldEntity::getId).toList())
                .stream()
                .collect(Collectors.groupingBy(EntityImage::getEntityId));
        return entities.stream()
                .sorted(Comparator.comparing(WorldEntity::getName, NAME_ORDER))
                .map(entity -> WorldEntityResponse.from(entity, imagesByEntity.getOrDefault(entity.getId(), List.of())))
                .toList();
    }

    public WorldEntityResponse findById(UUID id) {
        return respond(getEntity(id));
    }

    @Transactional
    public WorldEntityResponse create(UUID projectId, WorldEntityRequest request) {
        requireProject(projectId);
        WorldEntity entity = new WorldEntity(projectId, request.type());
        apply(entity, request);
        return respond(repository.save(entity));
    }

    @Transactional
    public WorldEntityResponse update(UUID id, WorldEntityRequest request) {
        WorldEntity entity = getEntity(id);
        apply(entity, request);
        return respond(repository.saveAndFlush(entity));
    }

    @Transactional
    public void delete(UUID id) {
        WorldEntity entity = getEntity(id);
        deleteFilesOf(entity);
        // the database removes the image rows together with the entity (ON DELETE CASCADE)
        repository.delete(entity);
    }

    /** removes the picture files of every entry in a book (used when the whole book is deleted) */
    @Transactional
    public void deleteMediaOfProject(UUID projectId) {
        for (WorldEntity entity : repository.findByProjectIdOrderByNameAsc(projectId)) {
            deleteFilesOf(entity);
        }
    }

    /**
     * every file an entry has: portrait, the uncut original of it, gallery pictures, then the folder.
     * The original has no row in the database, so it is looked up on disk; left behind it would keep a deleted
     * character's picture forever, in every later copy, and keep the folder from being removed.
     */
    private void deleteFilesOf(WorldEntity entity) {
        UUID id = entity.getId();
        if (entity.getImagePath() != null) {
            mediaStorage.deleteAfterCommit(entity.getImagePath());
        }
        String original = mediaStorage.find(folderOf(id), ORIGINAL);
        if (original != null) {
            mediaStorage.deleteAfterCommit(original);
        }
        for (EntityImage image : imageRepository.findByEntityIdOrderBySortOrderAsc(id)) {
            mediaStorage.deleteAfterCommit(image.getImagePath());
        }
        mediaStorage.deleteFolderAfterCommit(folderOf(id));
    }

    // ---------- portrait (the main picture, shown in the arch for characters) ----------

    /** the picture a portrait was cut from, kept whole so it can be fitted into the arch again */
    private static final String ORIGINAL = "portrait-original";

    /**
     * The arch shows only a cut of the picture. The picture itself is kept beside it, whole and in
     * its own format (original), so fitting it again can widen the cut and never cuts a cut again.
     * Without original (fitting the same picture again) the one kept before stays.
     */
    @Transactional
    public WorldEntityResponse uploadPortrait(UUID id, MultipartFile file, MultipartFile original) {
        WorldEntity entity = getEntity(id);
        String oldPath = entity.getImagePath();
        String newPath = mediaStorage.saveImage(file, folderOf(id), "portrait");
        if (oldPath != null && !oldPath.equals(newPath)) {
            mediaStorage.deleteAfterCommit(oldPath);
        }
        if (original != null && !original.isEmpty()) {
            String oldOriginal = mediaStorage.find(folderOf(id), ORIGINAL);
            String newOriginal = mediaStorage.saveImage(original, folderOf(id), ORIGINAL);
            if (oldOriginal != null && !oldOriginal.equals(newOriginal)) {
                mediaStorage.deleteAfterCommit(oldOriginal);
            }
        }
        entity.changeImage(newPath);
        return respond(repository.saveAndFlush(entity));
    }

    /** the whole picture behind the portrait; a portrait from before originals were kept is its own */
    public StoredImage getPortraitOriginal(UUID id) {
        WorldEntity entity = getEntity(id);
        if (entity.getImagePath() == null) {
            throw new NotFoundException("Entity has no portrait: " + id);
        }
        String original = mediaStorage.find(folderOf(id), ORIGINAL);
        String path = original != null ? original : entity.getImagePath();
        return new StoredImage(mediaStorage.load(path), mediaStorage.contentType(path));
    }

    public StoredImage getPortrait(UUID id) {
        String path = getEntity(id).getImagePath();
        if (path == null) {
            throw new NotFoundException("Entity has no portrait: " + id);
        }
        return new StoredImage(mediaStorage.load(path), mediaStorage.contentType(path));
    }

    @Transactional
    public WorldEntityResponse deletePortrait(UUID id) {
        WorldEntity entity = getEntity(id);
        if (entity.getImagePath() != null) {
            mediaStorage.deleteAfterCommit(entity.getImagePath());
            entity.changeImage(null);
        }
        String original = mediaStorage.find(folderOf(id), ORIGINAL);
        if (original != null) {
            mediaStorage.deleteAfterCommit(original);
        }
        return respond(repository.saveAndFlush(entity));
    }

    // ---------- other pictures (maps, sketches...) ----------

    @Transactional
    public WorldEntityResponse addImage(UUID entityId, MultipartFile file, String caption) {
        WorldEntity entity = getEntity(entityId);
        String cleanCaption = blankToNull(caption);
        // checked before the file is saved, so a refused upload leaves nothing behind
        if (cleanCaption != null && cleanCaption.length() > MAX_CAPTION) {
            throw new BadRequestException("A caption can have at most " + MAX_CAPTION + " characters");
        }
        String path = mediaStorage.saveImage(file, folderOf(entityId), UUID.randomUUID().toString());
        int order = imageRepository.findMaxSortOrder(entityId) + 1;
        imageRepository.save(new EntityImage(entityId, path, cleanCaption, order));
        return respond(entity);
    }

    public StoredImage getImage(UUID imageId) {
        EntityImage image = getImageRow(imageId);
        return new StoredImage(mediaStorage.load(image.getImagePath()), mediaStorage.contentType(image.getImagePath()));
    }

    @Transactional
    public WorldEntityResponse changeCaption(UUID imageId, String caption) {
        EntityImage image = getImageRow(imageId);
        image.changeCaption(blankToNull(caption));
        imageRepository.saveAndFlush(image);
        return respond(getEntity(image.getEntityId()));
    }

    @Transactional
    public WorldEntityResponse deleteImage(UUID imageId) {
        EntityImage image = getImageRow(imageId);
        mediaStorage.deleteAfterCommit(image.getImagePath());
        imageRepository.delete(image);
        imageRepository.flush();
        return respond(getEntity(image.getEntityId()));
    }

    // ---------- helpers ----------

    private WorldEntityResponse respond(WorldEntity entity) {
        return WorldEntityResponse.from(entity, imageRepository.findByEntityIdOrderBySortOrderAsc(entity.getId()));
    }

    private void apply(WorldEntity entity, WorldEntityRequest request) {
        List<EntityAttribute> attributes = request.attributes() == null
                ? List.of()
                : request.attributes().stream().map(AttributeDto::toAttribute).toList();
        entity.update(
                request.type(),
                request.name().trim(),
                blankToNull(request.epithet()),
                blankToNull(request.content()),
                attributes
        );
    }

    private static String folderOf(UUID entityId) {
        return "entities/" + entityId;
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

    private EntityImage getImageRow(UUID imageId) {
        return imageRepository.findById(imageId)
                .orElseThrow(() -> new NotFoundException("Image not found: " + imageId));
    }
}

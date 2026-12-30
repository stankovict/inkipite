package com.inkipite.project;

import com.inkipite.shared.exception.NotFoundException;
import com.inkipite.shared.media.MediaStorage;
import com.inkipite.world.WorldEntityService;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class ProjectService {

    private final ProjectRepository repository;
    private final MediaStorage mediaStorage;
    private final WorldEntityService worldEntityService;

    public ProjectService(ProjectRepository repository, MediaStorage mediaStorage, WorldEntityService worldEntityService) {
        this.repository = repository;
        this.mediaStorage = mediaStorage;
        this.worldEntityService = worldEntityService;
    }

    public List<ProjectResponse> findAll() {
        return repository.findAll(Sort.by("createdAt")).stream()
                .map(ProjectResponse::from)
                .toList();
    }

    public ProjectResponse findById(UUID id) {
        return ProjectResponse.from(getProject(id));
    }

    @Transactional
    public ProjectResponse create(ProjectRequest request) {
        Project project = new Project(request.name(), request.description());
        return ProjectResponse.from(repository.save(project));
    }

    @Transactional
    public ProjectResponse update(UUID id, ProjectRequest request) {
        Project project = getProject(id);
        project.update(request.name(), request.description());
        return ProjectResponse.from(repository.saveAndFlush(project));
    }

    @Transactional
    public void delete(UUID id) {
        Project project = getProject(id);
        if (project.getCoverImagePath() != null) {
            mediaStorage.deleteAfterCommit(project.getCoverImagePath());
        }
        if (project.getMapImagePath() != null) {
            mediaStorage.deleteAfterCommit(project.getMapImagePath());
        }
        // entries are removed by the database (ON DELETE CASCADE), their picture files by us
        worldEntityService.deleteMediaOfProject(id);
        repository.delete(project);
    }

    @Transactional
    public ProjectResponse uploadCover(UUID id, MultipartFile file) {
        Project project = getProject(id);
        String oldPath = project.getCoverImagePath();
        String newPath = mediaStorage.saveImage(file, "covers", id.toString());
        if (oldPath != null && !oldPath.equals(newPath)) {
            mediaStorage.deleteAfterCommit(oldPath);
        }
        project.changeCover(newPath);
        return ProjectResponse.from(repository.saveAndFlush(project));
    }

    public StoredImage getCover(UUID id) {
        String path = getProject(id).getCoverImagePath();
        if (path == null) {
            throw new NotFoundException("Project has no cover: " + id);
        }
        return new StoredImage(mediaStorage.load(path), mediaStorage.contentType(path));
    }

    @Transactional
    public ProjectResponse deleteCover(UUID id) {
        Project project = getProject(id);
        if (project.getCoverImagePath() != null) {
            mediaStorage.deleteAfterCommit(project.getCoverImagePath());
            project.changeCover(null);
        }
        return ProjectResponse.from(repository.saveAndFlush(project));
    }

    @Transactional
    public ProjectResponse uploadMap(UUID id, MultipartFile file) {
        Project project = getProject(id);
        String oldPath = project.getMapImagePath();
        String newPath = mediaStorage.saveImage(file, "maps", id.toString());
        if (oldPath != null && !oldPath.equals(newPath)) {
            mediaStorage.deleteAfterCommit(oldPath);
        }
        project.changeMap(newPath);
        return ProjectResponse.from(repository.saveAndFlush(project));
    }

    public StoredImage getMap(UUID id) {
        String path = getProject(id).getMapImagePath();
        if (path == null) {
            throw new NotFoundException("Project has no map: " + id);
        }
        return new StoredImage(mediaStorage.load(path), mediaStorage.contentType(path));
    }

    /** removes the picture; the marks stay, so a new map can be put under them */
    @Transactional
    public ProjectResponse deleteMap(UUID id) {
        Project project = getProject(id);
        if (project.getMapImagePath() != null) {
            mediaStorage.deleteAfterCommit(project.getMapImagePath());
            project.changeMap(null);
        }
        return ProjectResponse.from(repository.saveAndFlush(project));
    }

    private Project getProject(UUID id) {
        return repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Project not found: " + id));
    }
}

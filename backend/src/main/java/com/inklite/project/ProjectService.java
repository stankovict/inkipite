package com.inklite.project;

import com.inklite.shared.exception.NotFoundException;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class ProjectService {

    private final ProjectRepository repository;

    public ProjectService(ProjectRepository repository) {
        this.repository = repository;
    }

    public List<ProjectResponse> findAll() {
        return repository.findAll(Sort.by("name")).stream()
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
        repository.delete(getProject(id));
    }

    private Project getProject(UUID id) {
        return repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Project not found: " + id));
    }
}

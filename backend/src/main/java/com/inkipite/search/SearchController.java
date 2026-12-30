package com.inkipite.search;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
public class SearchController {

    private final SearchService service;

    public SearchController(SearchService service) {
        this.service = service;
    }

    /** e.g. GET /api/v1/projects/{id}/search?q=karta */
    @GetMapping("/api/v1/projects/{projectId}/search")
    public List<SearchResult> search(@PathVariable UUID projectId,
                                     @RequestParam(name = "q", defaultValue = "") String query) {
        return service.search(projectId, query);
    }
}

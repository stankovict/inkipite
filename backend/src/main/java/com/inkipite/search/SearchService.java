package com.inkipite.search;

import com.inkipite.chronicle.ChronicleEvent;
import com.inkipite.chronicle.ChronicleEventRepository;
import com.inkipite.project.Project;
import com.inkipite.project.ProjectRepository;
import com.inkipite.shared.exception.NotFoundException;
import com.inkipite.world.EntityAttribute;
import com.inkipite.world.WorldEntity;
import com.inkipite.world.WorldEntityRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

/**
 * Searches one book: names, short lines under names, facts, long texts, the book's introduction
 * and the events of the chronicle.
 * A book holds hundreds of entries at most, so looking through them in memory is quick and lets us
 * ignore diacritics properly.
 */
@Service
@Transactional(readOnly = true)
public class SearchService {

    private static final int MAX_RESULTS = 30;
    private static final int SNIPPET_AROUND = 60;

    private final ProjectRepository projectRepository;
    private final WorldEntityRepository entityRepository;
    private final ChronicleEventRepository eventRepository;

    public SearchService(ProjectRepository projectRepository,
                         WorldEntityRepository entityRepository,
                         ChronicleEventRepository eventRepository) {
        this.projectRepository = projectRepository;
        this.entityRepository = entityRepository;
        this.eventRepository = eventRepository;
    }

    public List<SearchResult> search(UUID projectId, String query) {
        Project book = projectRepository.findById(projectId)
                .orElseThrow(() -> new NotFoundException("Project not found: " + projectId));
        TextMatcher matcher = new TextMatcher(query == null ? "" : query.trim());
        if (matcher.isEmpty()) {
            return List.of();
        }

        List<Scored> hits = new ArrayList<>();
        for (WorldEntity entity : entityRepository.findByProjectIdOrderByNameAsc(projectId)) {
            Scored best = bestHit(entity, matcher);
            if (best != null) {
                hits.add(best);
            }
        }

        for (ChronicleEvent event : eventRepository.findByProjectId(projectId)) {
            Scored hit = eventHit(event, matcher);
            if (hit != null) {
                hits.add(hit);
            }
        }

        int[] inIntro = matcher.find(book.getDescription());
        if (inIntro != null) {
            hits.add(new Scored(0.8, snippet("BOOK", book.getId(), book.getName(), "uvod", book.getDescription(), inIntro)));
        }

        return hits.stream()
                .sorted(Comparator.comparingDouble(Scored::score).reversed()
                        .thenComparing(s -> s.result().name(), String.CASE_INSENSITIVE_ORDER))
                .limit(MAX_RESULTS)
                .map(Scored::result)
                .toList();
    }

    private record Scored(double score, SearchResult result) {
    }

    /** the most telling place the words appear in one entry: its name beats a fact, a fact beats the long text */
    private Scored bestHit(WorldEntity entity, TextMatcher matcher) {
        String kind = entity.getType().name();
        int[] at = matcher.find(entity.getName());
        if (at != null) {
            double score = matcher.startsWith(entity.getName()) ? 4 : 3;
            return new Scored(score, new SearchResult(kind, entity.getId(), entity.getName(), "ime",
                    entity.getEpithet() == null ? "" : entity.getEpithet(), 0, 0));
        }
        at = matcher.find(entity.getEpithet());
        if (at != null) {
            return new Scored(2, snippet(kind, entity.getId(), entity.getName(), "podnaslov", entity.getEpithet(), at));
        }
        for (EntityAttribute attribute : entity.getAttributes()) {
            String line = attribute.getLabel() + ": " + (attribute.getValue() == null ? "" : attribute.getValue());
            at = matcher.find(line);
            if (at != null) {
                return new Scored(1.5, snippet(kind, entity.getId(), entity.getName(), "podaci", line, at));
            }
        }
        at = matcher.find(entity.getContent());
        if (at != null) {
            return new Scored(1, snippet(kind, entity.getId(), entity.getName(), "tekst", entity.getContent(), at));
        }
        return null;
    }

    /** an event's title counts like a fact, its description like a long text */
    private Scored eventHit(ChronicleEvent event, TextMatcher matcher) {
        String name = event.getYear() == null ? event.getTitle() : event.getYear() + ". " + event.getTitle();
        int[] at = matcher.find(event.getTitle());
        if (at != null) {
            return new Scored(1.6, snippet("EVENT", event.getId(), name, "hronika", event.getTitle(), at));
        }
        at = matcher.find(event.getDescription());
        if (at != null) {
            return new Scored(0.9, snippet("EVENT", event.getId(), name, "hronika", event.getDescription(), at));
        }
        return null;
    }

    /** cuts a short piece of text around the match, on word boundaries, with … where it was cut */
    private static SearchResult snippet(String kind, UUID id, String name, String field, String text, int[] at) {
        int from = Math.max(0, at[0] - SNIPPET_AROUND);
        int to = Math.min(text.length(), at[0] + at[1] + SNIPPET_AROUND);
        while (from > 0 && !Character.isWhitespace(text.charAt(from - 1))) {
            from--;
        }
        while (to < text.length() && !Character.isWhitespace(text.charAt(to))) {
            to++;
        }
        String prefix = from > 0 ? "…" : "";
        String suffix = to < text.length() ? "…" : "";
        String piece = text.substring(from, to).replaceAll("\\s+", " ");
        // collapsing whitespace may shift the match, so find it again inside the piece
        String original = text.substring(at[0], at[0] + at[1]).replaceAll("\\s+", " ");
        int start = piece.indexOf(original);
        if (start < 0) {
            start = 0;
        }
        return new SearchResult(kind, id, name, field, prefix + piece + suffix,
                prefix.length() + start, original.length());
    }
}

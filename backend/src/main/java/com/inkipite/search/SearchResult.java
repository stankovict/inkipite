package com.inkipite.search;

import java.util.UUID;

/**
 * One hit. kind is an entity type (CHARACTER, LOCATION...) or BOOK for the book's own introduction.
 * The snippet is a piece of the text where the words were found; the match is
 * snippet.substring(matchStart, matchStart + matchLength).
 */
public record SearchResult(
        String kind,
        UUID id,
        String name,
        String field,
        String snippet,
        int matchStart,
        int matchLength
) {
}

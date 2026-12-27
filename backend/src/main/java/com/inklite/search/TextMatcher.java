package com.inklite.search;

import java.text.Normalizer;

/**
 * Finds a query in text ignoring case and Serbian diacritics: "djordje" and "dorde" find "Đorđe",
 * "cas" finds "čas". Positions are reported in the original text, so the match can be highlighted there.
 */
final class TextMatcher {

    private final String normalizedQuery;

    TextMatcher(String query) {
        this.normalizedQuery = normalize(query).text();
    }

    boolean isEmpty() {
        return normalizedQuery.isBlank();
    }

    /** {start, length} in the original text, or null */
    int[] find(String text) {
        if (text == null || text.isEmpty()) {
            return null;
        }
        Normalized n = normalize(text);
        int at = n.text().indexOf(normalizedQuery);
        if (at < 0) {
            return null;
        }
        int start = n.origin()[at];
        int endExclusive = n.originEnd()[at + normalizedQuery.length() - 1];
        return new int[]{start, endExclusive - start};
    }

    boolean startsWith(String text) {
        return text != null && normalize(text).text().startsWith(normalizedQuery);
    }

    /** origin[i] / originEnd[i]: the part of the original text that normalized character i came from */
    private record Normalized(String text, int[] origin, int[] originEnd) {
    }

    /** lower case, no diacritics, and đ / dj both become d (people write Đorđe as djordje or dorde) */
    private static Normalized normalize(String text) {
        StringBuilder out = new StringBuilder(text.length());
        int[] origin = new int[text.length() + 1];
        int[] originEnd = new int[text.length() + 1];
        int i = 0;
        while (i < text.length()) {
            char c = Character.toLowerCase(text.charAt(i));
            int used = 1;
            String replacement;
            if (c == 'đ') {
                replacement = "d";
            } else if (c == 'd' && i + 1 < text.length() && Character.toLowerCase(text.charAt(i + 1)) == 'j') {
                replacement = "d";
                used = 2;
            } else {
                replacement = Normalizer.normalize(String.valueOf(c), Normalizer.Form.NFD)
                        .replaceAll("\\p{M}", "");
            }
            for (int k = 0; k < replacement.length(); k++) {
                origin[out.length()] = i;
                originEnd[out.length()] = i + used;
                out.append(replacement.charAt(k));
            }
            i += used;
        }
        return new Normalized(out.toString(), origin, originEnd);
    }
}

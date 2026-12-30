package com.inkipite.search;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TextMatcherTest {

    /** the part of the original text that was found */
    private static String found(String query, String text) {
        int[] at = new TextMatcher(query).find(text);
        return at == null ? null : text.substring(at[0], at[0] + at[1]);
    }

    @Test
    void ignoresCaseAndDiacritics() {
        assertEquals("Čas", found("cas", "Čas istorije"));
        assertEquals("ŠUMA", found("suma", "Velika ŠUMA"));
        assertEquals("ć", found("ć", "Kraljević"));
    }

    @Test
    void djAndDjBothFindDj() {
        assertEquals("Đorđe", found("djordje", "Đorđe Petrović"));
        assertEquals("Đorđe", found("dorde", "Đorđe Petrović"));
        assertEquals("Djordje", found("đorđe", "Djordje"));
    }

    @Test
    void reportsPositionsInTheOriginalText() {
        // "dj" is two letters in the text but one after normalizing; the match must still cover all of it
        String text = "pre toga Djurdjevdan, posle";
        assertEquals("Djurdjevdan", found("đurđevdan", text));
    }

    @Test
    void lettersThatBecomeSeveralDoNotBreakTheSearch() {
        // a Korean syllable turns into two or three letters when diacritics are taken apart
        assertEquals("x", found("x", "한국어 텍스트 x"));
        assertEquals("한국", found("한국", "한국어"));
    }

    @Test
    void emptyAndMissing() {
        assertTrue(new TextMatcher("   ").isEmpty());
        assertNull(found("zmaj", "Nema ga ovde"));
        assertNull(new TextMatcher("zmaj").find(null));
    }

    @Test
    void startsWithIgnoresDiacriticsToo() {
        assertTrue(new TextMatcher("dor").startsWith("Đorđe"));
        assertFalse(new TextMatcher("orđe").startsWith("Đorđe"));
    }
}

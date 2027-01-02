package com.inkipite.backup;

import com.inkipite.shared.exception.BadRequestException;
import org.slf4j.LoggerFactory;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * A copy's database.sql is run by H2, and H2 runs more than tables and rows: CALL FILE_WRITE(...)
 * writes any file, CREATE ALIAS runs Java. A copy that came from someone else could do that on this
 * computer. So before a restore the script is read token by token, strings and quoted names kept
 * whole, and only what H2's own SCRIPT writes is let through: users, schemas, sequences, tables,
 * indexes, constraints, rows, comments and a few harmless settings. No function calls and nothing that reaches
 * outside the database; a nested (VALUES ...) or (TABLE x) is let through, as it only reads the database itself.
 * A copy Inkipite made always passes; anything else is refused before a thing is changed.
 */
final class SafeScript {

    private enum Kind { WORD, STRING, NAME, NUMBER, PUNCT }

    private record Token(Kind kind, String text) {
        boolean is(String word) {
            return kind == Kind.WORD && text.equalsIgnoreCase(word);
        }
    }

    /** words that may stand before "(": type sizes, key column lists, VALUES rows */
    private static final Set<String> BEFORE_PAREN = Set.of(
            "VARYING", "VARCHAR", "CHAR", "CHARACTER", "KEY", "NUMERIC", "DECIMAL", "TIMESTAMP", "TIME",
            "FLOAT", "BINARY", "VARBINARY", "VALUES", "UNIQUE");
    /** never in a copy Inkipite makes; refused anywhere, even after an allowed start */
    private static final Set<String> NEVER = Set.of(
            "SELECT", "CALL", "ALIAS", "TRIGGER", "RUNSCRIPT", "SCRIPT", "LINKED", "EXECUTE", "CHECK", "DOMAIN", "AGGREGATE",
            // CREATE TABLE ... AS VALUES (...) and GENERATED columns run an expression; ENGINE and WITH make H2 load a class by name
            "AS", "GENERATED", "ENGINE", "WITH");
    /** a quoted name may stand before "(" only as the table after these: the column list of a table, a key or an index */
    private static final Set<String> BEFORE_TABLE = Set.of("TABLE", "REFERENCES", "ON");
    /** what SCRIPT writes after DEFAULT; an expression there would run on every later insert, and end up in every later copy */
    private static final Set<String> DEFAULT_WORDS = Set.of("CURRENT_TIMESTAMP", "TRUE", "FALSE", "NULL");
    /** the few settings SCRIPT may write first; none of them reaches outside the database */
    private static final Set<String> SETTINGS = Set.of(
            "DB_CLOSE_DELAY", "DEFAULT_LOCK_TIMEOUT", "WRITE_DELAY", "CACHE_SIZE", "DEFAULT_TABLE_TYPE");

    private SafeScript() {
    }

    static void check(String script) {
        List<Token> statement = new ArrayList<>();
        for (Token token : tokens(script)) {
            if (token.kind() == Kind.PUNCT && token.text().equals(";")) {
                checkStatement(statement);
                statement.clear();
            } else {
                statement.add(token);
            }
        }
        checkStatement(statement);
    }

    private static void checkStatement(List<Token> s) {
        if (s.isEmpty()) {
            return;
        }
        boolean allowed =
                starts(s, "CREATE", "USER") || starts(s, "CREATE", "SCHEMA") || starts(s, "CREATE", "SEQUENCE")
                || starts(s, "CREATE", "CACHED", "TABLE") || starts(s, "CREATE", "MEMORY", "TABLE") || starts(s, "CREATE", "TABLE")
                || starts(s, "CREATE", "INDEX") || starts(s, "CREATE", "UNIQUE", "INDEX") || starts(s, "CREATE", "PRIMARY", "KEY")
                || (starts(s, "ALTER", "TABLE") && contains(s, "ADD") && contains(s, "CONSTRAINT"))
                || (starts(s, "INSERT", "INTO") && contains(s, "VALUES"))
                || starts(s, "COMMENT", "ON")
                || (s.size() <= 4 && s.get(0).is("SET") && s.size() > 1 && SETTINGS.contains(s.get(1).text().toUpperCase(Locale.ROOT)));
        if (!allowed) {
            refuse("statement " + s.get(0).text() + " " + (s.size() > 1 ? s.get(1).text() : ""));
        }
        for (int i = 0; i < s.size(); i++) {
            Token t = s.get(i);
            boolean beforeParen = i + 1 < s.size() && s.get(i + 1).kind() == Kind.PUNCT && s.get(i + 1).text().equals("(");
            // H2 calls "FILE_WRITE"(...) just as it calls FILE_WRITE(...), so a quoted name is checked too:
            // SCRIPT only writes one before "(" as "SCHEMA"."TABLE"( after TABLE, REFERENCES or ON
            if (t.kind() == Kind.NAME && beforeParen
                    && !(i >= 3 && s.get(i - 1).text().equals(".") && s.get(i - 2).kind() == Kind.NAME
                         && s.get(i - 3).kind() == Kind.WORD && BEFORE_TABLE.contains(s.get(i - 3).text().toUpperCase(Locale.ROOT)))) {
                refuse("quoted name before (");
            }
            if (t.is("DEFAULT") && !plainDefault(s, i + 1)) {
                refuse("DEFAULT with an expression");
            }
            if (t.kind() == Kind.WORD) {
                String word = t.text().toUpperCase(Locale.ROOT);
                boolean call = i + 1 < s.size() && s.get(i + 1).text().equals("(") && s.get(i + 1).kind() == Kind.PUNCT;
                if (NEVER.contains(word) || (call && !BEFORE_PAREN.contains(word))) {
                    refuse(word + (call ? "(" : ""));
                }
            }
        }
    }

    private static boolean plainDefault(List<Token> s, int i) {
        if (i < s.size() && s.get(i).text().equals("-")) {
            i++;
        }
        if (i >= s.size()) {
            return false;
        }
        Token v = s.get(i);
        boolean value = v.kind() == Kind.NUMBER || v.kind() == Kind.STRING
                || (v.kind() == Kind.WORD && DEFAULT_WORDS.contains(v.text().toUpperCase(Locale.ROOT)));
        // the value must be all there is: DEFAULT 1 + "F"(...) is an expression too
        Token next = i + 1 < s.size() ? s.get(i + 1) : null;
        return value && (next == null || next.kind() == Kind.WORD || next.text().equals(",") || next.text().equals(")"));
    }

    private static boolean starts(List<Token> s, String... words) {
        if (s.size() < words.length) {
            return false;
        }
        for (int i = 0; i < words.length; i++) {
            if (!s.get(i).is(words[i])) {
                return false;
            }
        }
        return true;
    }

    private static boolean contains(List<Token> s, String word) {
        return s.stream().anyMatch(t -> t.is(word));
    }

    private static List<Token> tokens(String sql) {
        List<Token> out = new ArrayList<>();
        int i = 0;
        int n = sql.length();
        while (i < n) {
            char c = sql.charAt(i);
            if (c == ' ' || c == '\t' || c == '\n' || c == '\r') {
                // only the spaces SCRIPT writes; H2 may read other odd characters differently than this reader does
                i++;
            } else if (c == '-' && i + 1 < n && sql.charAt(i + 1) == '-') {
                // H2 ends a line comment at \r as well as \n; ending it only at \n would hide a statement H2 runs
                while (i < n && sql.charAt(i) != '\n' && sql.charAt(i) != '\r') {
                    i++;
                }
            } else if (c == '/' && i + 1 < n && sql.charAt(i + 1) == '*') {
                // SCRIPT never writes block comments, and where they end is H2's business; not worth guessing
                refuse("block comment");
            } else if (c == '\'') {
                i = quoted(sql, i, '\'');
                out.add(new Token(Kind.STRING, ""));
            } else if ((c == 'U' || c == 'u') && sql.startsWith("&'", i + 1)) {
                // U&'...' is how SCRIPT writes text with letters outside ASCII
                i = quoted(sql, i + 2, '\'');
                out.add(new Token(Kind.STRING, ""));
            } else if ((c == 'X' || c == 'x') && i + 1 < n && sql.charAt(i + 1) == '\'') {
                i = quoted(sql, i + 1, '\'');
                out.add(new Token(Kind.STRING, ""));
            } else if (c == '"') {
                i = quoted(sql, i, '"');
                out.add(new Token(Kind.NAME, ""));
            } else if (Character.isDigit(c)) {
                int start = i;
                while (i < n && (Character.isDigit(sql.charAt(i)) || sql.charAt(i) == '.')) {
                    i++;
                }
                if (i < n && (sql.charAt(i) == 'e' || sql.charAt(i) == 'E')) {
                    i++;
                    if (i < n && (sql.charAt(i) == '+' || sql.charAt(i) == '-')) {
                        i++;
                    }
                    while (i < n && Character.isDigit(sql.charAt(i))) {
                        i++;
                    }
                }
                out.add(new Token(Kind.NUMBER, sql.substring(start, i)));
            } else if (Character.isLetter(c) || c == '_') {
                int start = i;
                while (i < n && (Character.isLetterOrDigit(sql.charAt(i)) || sql.charAt(i) == '_')) {
                    i++;
                }
                out.add(new Token(Kind.WORD, sql.substring(start, i)));
            } else if ("(),;.-+".indexOf(c) >= 0) {
                out.add(new Token(Kind.PUNCT, String.valueOf(c)));
                i++;
            } else {
                // $$ blocks, [, =, and the rest never appear in a copy Inkipite makes
                refuse("character " + c);
            }
        }
        return out;
    }

    /** the index just after a quoted string or name starting at i; a doubled quote stays inside */
    private static int quoted(String sql, int i, char quote) {
        int j = i + 1;
        while (true) {
            int end = sql.indexOf(quote, j);
            if (end < 0) {
                refuse("unclosed quote");
            }
            if (end + 1 < sql.length() && sql.charAt(end + 1) == quote) {
                j = end + 2;
            } else {
                return end + 1;
            }
        }
    }

    /** the reason goes to the log, for whoever looks into a refused copy; the person sees one plain message */
    private static void refuse(String why) {
        LoggerFactory.getLogger(SafeScript.class).warn("Refused a copy's database.sql: {}", why);
        throw new BadRequestException("Not a copy made by Inkipite; it was not restored");
    }
}

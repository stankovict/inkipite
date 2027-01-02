package com.inkipite.lock;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

/**
 * With a password set, the API (books, pictures, copies, everything under /api) answers only a
 * browser holding a key; anything else gets 401 and the page shows the lock screen. The pages of
 * the app themselves hold nothing of the books, so they load as before.
 * Right after LocalOnlyFilter, so a foreign site is turned away before it learns anything.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class LockFilter extends OncePerRequestFilter {

    static final String COOKIE = "inkipite-key";

    /**
     * Free without a key: asking whether it is locked, opening and closing it, and the launcher's
     * ping and shutdown (switching the app off shows nothing and must work from the start menu).
     */
    private static final Set<String> FREE = Set.of(
            "GET /api/v1/lock", "POST /api/v1/lock/open", "POST /api/v1/lock/close",
            "GET /api/v1/ping", "POST /api/v1/shutdown");

    private final LockService lock;

    public LockFilter(LockService lock) {
        this.lock = lock;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        if (!lock.isSet() || !path.startsWith("/api/")
                || FREE.contains(request.getMethod() + " " + path) || lock.isOpen(keyOf(request))) {
            chain.doFilter(request, response);
            return;
        }
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/problem+json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(
                "{\"type\":\"about:blank\",\"title\":\"Locked\",\"status\":401,\"detail\":\"The books are locked\"}");
    }

    static String keyOf(HttpServletRequest request) {
        if (request.getCookies() == null) {
            return null;
        }
        for (Cookie cookie : request.getCookies()) {
            if (COOKIE.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }
}

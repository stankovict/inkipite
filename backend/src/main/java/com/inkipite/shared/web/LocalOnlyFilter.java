package com.inkipite.shared.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Inkipite answers only to itself (and, with a password set, only to a browser holding the key: LockFilter).
 *
 * Host: a web page can point its own domain name at 127.0.0.1 ("DNS rebinding") and then read
 * our API as if it were the same site. Such a request still carries that foreign name in Host,
 * so it is refused.
 *
 * Origin: a page of another site can still send a form or a fetch to 127.0.0.1. When it tries to
 * change something, the browser names that site in Origin, so the request is refused.
 *
 * A request without these headers is let through: the launcher's curl or Invoke-WebRequest
 * sends no Origin, and a browser always sends Host and, for writes from another site, Origin.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class LocalOnlyFilter extends OncePerRequestFilter {

    /** reading is safe: without CORS headers another site cannot see the answer */
    private static final Set<String> READ_ONLY_METHODS = Set.of("GET", "HEAD", "OPTIONS", "TRACE");

    private final Set<String> hosts;
    private final Set<String> origins;

    public LocalOnlyFilter(@Value("${inkipite.allowed-hosts}") String allowedHosts) {
        this.hosts = Arrays.stream(allowedHosts.split(","))
                .map(host -> host.trim().toLowerCase(Locale.ROOT))
                .filter(host -> !host.isEmpty())
                .collect(Collectors.toUnmodifiableSet());
        this.origins = hosts.stream()
                .map(host -> "http://" + host)
                .collect(Collectors.toUnmodifiableSet());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        // pictures are always sent with their real type; this stops the browser from guessing another
        response.setHeader("X-Content-Type-Options", "nosniff");

        String host = request.getHeader("Host");
        if (host != null && !hosts.contains(host.trim().toLowerCase(Locale.ROOT))) {
            refuse(response, "Inkipite answers only to its own address");
            return;
        }

        String origin = request.getHeader("Origin");
        if (origin != null
                && !READ_ONLY_METHODS.contains(request.getMethod())
                && !origins.contains(origin.trim().toLowerCase(Locale.ROOT))) {
            refuse(response, "Changes are accepted only from Inkipite itself");
            return;
        }

        chain.doFilter(request, response);
    }

    /** the same problem-details shape as every other error of the API */
    private static void refuse(HttpServletResponse response, String detail) throws IOException {
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType("application/problem+json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(
                "{\"type\":\"about:blank\",\"title\":\"Forbidden\",\"status\":403,\"detail\":\"" + detail + "\"}");
    }
}

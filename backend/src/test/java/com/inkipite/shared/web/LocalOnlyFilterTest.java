package com.inkipite.shared.web;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

class LocalOnlyFilterTest {

    private final LocalOnlyFilter filter =
            new LocalOnlyFilter("localhost:8765, 127.0.0.1:8765, localhost:4200, 127.0.0.1:4200");

    @Test
    void launcherPingWithoutOriginPasses() throws Exception {
        assertPasses(request("GET", "/api/v1/ping", "localhost:8765", null));
        assertPasses(request("GET", "/api/v1/ping", "127.0.0.1:8765", null));
    }

    @Test
    void requestWithoutHostPasses() throws Exception {
        // a browser always sends Host, so a missing one cannot be a rebinding attack
        assertPasses(request("POST", "/api/v1/projects", null, null));
    }

    @Test
    void devServerPasses() throws Exception {
        assertPasses(request("POST", "/api/v1/projects", "localhost:4200", "http://localhost:4200"));
    }

    @Test
    void ownPagePasses() throws Exception {
        assertPasses(request("DELETE", "/api/v1/entities/1", "localhost:8765", "http://localhost:8765"));
        assertPasses(request("PUT", "/api/v1/entities/1", "127.0.0.1:8765", "http://127.0.0.1:8765"));
    }

    @Test
    void foreignHostIsRefused() throws Exception {
        assertRefused(request("GET", "/api/v1/projects", "evil.example:8765", null));
        assertRefused(request("GET", "/", "evil.example", null));
    }

    @Test
    void writeFromAnotherSiteIsRefused() throws Exception {
        assertRefused(request("POST", "/api/v1/backups", "127.0.0.1:8765", "https://evil.example"));
        assertRefused(request("POST", "/api/v1/backups", "127.0.0.1:8765", "null"));
    }

    @Test
    void readWithForeignOriginPasses() throws Exception {
        // the browser will not show the answer to the other site anyway (no CORS headers)
        assertPasses(request("GET", "/api/v1/projects", "localhost:8765", "https://evil.example"));
    }

    @Test
    void everyAnswerForbidsTypeGuessing() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request("GET", "/", "localhost:8765", null), response, new MockFilterChain());
        assertEquals("nosniff", response.getHeader("X-Content-Type-Options"));
    }

    private static MockHttpServletRequest request(String method, String uri, String host, String origin) {
        MockHttpServletRequest request = new MockHttpServletRequest(method, uri);
        if (host != null) {
            request.addHeader("Host", host);
        }
        if (origin != null) {
            request.addHeader("Origin", origin);
        }
        return request;
    }

    private void assertPasses(MockHttpServletRequest request) throws Exception {
        MockFilterChain chain = new MockFilterChain();
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, chain);
        assertNotNull(chain.getRequest(), "should reach the app: " + request.getMethod() + " " + request.getRequestURI());
        assertEquals(200, response.getStatus());
    }

    private void assertRefused(MockHttpServletRequest request) throws Exception {
        MockFilterChain chain = new MockFilterChain();
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, chain);
        assertNull(chain.getRequest(), "should be stopped: " + request.getMethod() + " " + request.getRequestURI());
        assertEquals(403, response.getStatus());
    }
}

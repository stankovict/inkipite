package com.inkipite.lock;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.net.ServerSocket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * The lock over real HTTP, through Tomcat: it decodes %61 to "a" and drops ;x before Spring picks a
 * controller, which MockMvc does not, so only a real request shows whether such an address gets in.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT)
class LockHttpTest {

    private static final Path LOCK_FILE = Path.of(System.getProperty("java.io.tmpdir"), "inkipite-test", "lock-http", "lozinka");
    private static int port;

    /**
     * a free port picked here rather than a fixed one, which fails whenever something else holds it. Not
     * RANDOM_PORT: the Host check needs the port before the server starts. A lock file left by an interrupted
     * run is removed first, since the service reads it on start and would then refuse to set a new password.
     */
    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) throws Exception {
        try (ServerSocket socket = new ServerSocket(0)) {
            port = socket.getLocalPort();
        }
        Files.deleteIfExists(LOCK_FILE);
        registry.add("server.port", () -> port);
        registry.add("inkipite.allowed-hosts", () -> "127.0.0.1:" + port);
        registry.add("inkipite.lock-file", LOCK_FILE::toString);
    }

    @Autowired
    private LockService lock;

    private final HttpClient http = HttpClient.newHttpClient();

    @BeforeEach
    void setUp() {
        lock.wrongPause = 0;
        lock.setPassword(null, "tajna");
    }

    @AfterEach
    void takeThePasswordOff() {
        if (lock.isSet()) {
            lock.remove("tajna");
        }
    }

    private int get(String path) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).GET().build(), HttpResponse.BodyHandlers.discarding()).statusCode();
    }

    @Test
    void noSpellingOfTheAddressGetsPastTheLock() throws Exception {
        assertEquals(401, get("/api/v1/projects"));
        for (String sneaky : List.of(
                "/%61pi/v1/projects", "/%41PI/v1/projects", "/API/v1/projects", "/api;x/v1/projects", "/api/v1;x/projects",
                "//api/v1/projects", "/api/v1/./projects", "/api/v1/ping/../projects", "/api/v1/ping/..%2fprojects",
                "/%2561pi/v1/projects", "/api/v1/lock/..;/../projects", "/api/v1/backups")) {
            int status = get(sneaky);
            // refused as odd (400), locked (401) or not found (404); a 500 would be a failure too
            assertTrue(Set.of(400, 401, 404).contains(status), sneaky + " gave " + status);
        }
        // the launcher's ping and the page's own question still work without the key
        assertEquals(200, get("/api/v1/ping"));
        assertEquals(200, get("/api/v1/lock"));
        // and the app's own files are not behind the lock, so the lock screen itself can load
        // (a missing file, as the built pages may not be there while testing: not found, not locked)
        assertEquals(404, get("/nema-takvog-fajla.js"));
    }
}

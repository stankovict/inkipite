package com.inkipite.lock;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

/**
 * The lock over real HTTP, through Tomcat: it decodes %61 to "a" and drops ;x before Spring picks a
 * controller, which MockMvc does not, so only a real request shows whether such an address gets in.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT, properties = {
        "server.port=18799",
        "inkipite.allowed-hosts=127.0.0.1:18799",
        "inkipite.lock-file=${java.io.tmpdir}/inkipite-test/lock-http/lozinka"})
class LockHttpTest {

    private static final String BASE = "http://127.0.0.1:18799";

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
        return http.send(HttpRequest.newBuilder(URI.create(BASE + path)).GET().build(), HttpResponse.BodyHandlers.discarding()).statusCode();
    }

    @Test
    void noSpellingOfTheAddressGetsPastTheLock() throws Exception {
        assertEquals(401, get("/api/v1/projects"));
        for (String sneaky : List.of(
                "/%61pi/v1/projects", "/%41PI/v1/projects", "/API/v1/projects", "/api;x/v1/projects", "/api/v1;x/projects",
                "//api/v1/projects", "/api/v1/./projects", "/api/v1/ping/../projects", "/api/v1/ping/..%2fprojects",
                "/%2561pi/v1/projects", "/api/v1/lock/..;/../projects", "/api/v1/backups")) {
            int status = get(sneaky);
            assertNotEquals(200, status, sneaky);
        }
        // the launcher's ping and the page's own question still work without the key
        assertEquals(200, get("/api/v1/ping"));
        assertEquals(200, get("/api/v1/lock"));
        // and the app's own files are not behind the lock, so the lock screen itself can load
        // (a missing file, as the built pages may not be there while testing: not found, not locked)
        assertEquals(404, get("/nema-takvog-fajla.js"));
    }
}

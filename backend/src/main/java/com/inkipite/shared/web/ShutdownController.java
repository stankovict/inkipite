package com.inkipite.shared.web;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ApplicationContext;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Lets the stop script close Inkipite properly.
 * On Windows the only other way is to kill the process, and then H2 has no chance to write
 * the last changes and close the database. Here Spring shuts down in order, H2 included.
 * Other sites cannot call this: LocalOnlyFilter refuses their requests.
 */
@RestController
public class ShutdownController {

    private static final Logger log = LoggerFactory.getLogger(ShutdownController.class);

    private final ApplicationContext context;

    public ShutdownController(ApplicationContext context) {
        this.context = context;
    }

    @PostMapping("/api/v1/shutdown")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public Map<String, String> shutdown() {
        // a separate thread, so this answer still reaches the script before the server stops
        Thread stopper = new Thread(() -> {
            try {
                Thread.sleep(300);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            log.info("Stopping, as the stop script asked");
            System.exit(SpringApplication.exit(context, () -> 0));
        }, "inkipite-shutdown");
        stopper.start();
        return Map.of("app", "inkipite", "status", "stopping");
    }
}

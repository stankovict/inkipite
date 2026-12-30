package com.inkipite.shared.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * When the app runs as one jar, the Angular pages are served by Spring Boot.
 * Addresses like /knjiga/... belong to Angular, so they get index.html and Angular takes it from there.
 */
@Controller
public class SpaController {

    @GetMapping({"/knjiga/**", "/unos/**"})
    public String forwardToApp() {
        return "forward:/index.html";
    }
}

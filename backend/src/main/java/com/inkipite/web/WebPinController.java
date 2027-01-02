package com.inkipite.web;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
public class WebPinController {

    private final WebPinService service;

    public WebPinController(WebPinService service) {
        this.service = service;
    }

    @GetMapping("/api/v1/projects/{id}/web-pins")
    public List<WebPinDto> forBook(@PathVariable UUID id) {
        return service.forBook(id);
    }

    @PutMapping("/api/v1/projects/{id}/web-pins")
    public List<WebPinDto> replace(@PathVariable UUID id, @RequestBody List<WebPinDto> pins) {
        return service.replace(id, pins);
    }
}

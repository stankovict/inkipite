package com.inkipite.project;

import org.springframework.core.io.Resource;

public record StoredImage(Resource resource, String contentType) {
}

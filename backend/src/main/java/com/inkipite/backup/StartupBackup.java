package com.inkipite.backup;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Makes a copy when the app starts, if the last one is more than a day old.
 * Tests turn it off (inkipite.startup-backup: false), so they never write into a backup folder.
 */
@Component
@ConditionalOnProperty(prefix = "inkipite", name = "startup-backup", havingValue = "true", matchIfMissing = true)
public class StartupBackup {

    private static final Logger log = LoggerFactory.getLogger(StartupBackup.class);

    private final BackupService service;

    public StartupBackup(BackupService service) {
        this.service = service;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void backupIfDue() {
        try {
            if (service.olderThanHours(24)) {
                service.create();
            }
        } catch (RuntimeException e) {
            // a failed copy must never stop the app from starting
            log.warn("Automatic backup failed", e);
        }
    }
}

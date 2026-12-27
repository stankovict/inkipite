package com.inklite.backup;

import java.time.LocalDateTime;

public record BackupInfo(String fileName, String folder, long sizeBytes, LocalDateTime createdAt) {
}

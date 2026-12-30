package com.inkipite.backup;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** which backup copies stay when a new one is made */
class BackupRotationTest {

    /** Monday 7 December 2026, noon; every test counts back from here */
    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 7, 12, 0);

    private static BackupInfo copy(LocalDateTime made) {
        return new BackupInfo("inkipite-" + made + ".zip", "backups", 1, made);
    }

    @Test
    void manyRestartsInOneDayDoNotPushOutOlderWeeks() {
        List<BackupInfo> newestFirst = new ArrayList<>();
        // 15 copies today, one every minute
        for (int i = 0; i < 15; i++) {
            newestFirst.add(copy(NOW.minusMinutes(i)));
        }
        // and one copy in each of the 3 weeks before
        BackupInfo week1 = copy(NOW.minusWeeks(1));
        BackupInfo week2 = copy(NOW.minusWeeks(2));
        BackupInfo week3 = copy(NOW.minusWeeks(3));
        newestFirst.addAll(List.of(week1, week2, week3));

        Set<String> keep = BackupService.toKeep(newestFirst, 10, 8);

        // the 10 newest of today, and the older weeks
        assertEquals(13, keep.size());
        assertTrue(keep.contains(week1.fileName()));
        assertTrue(keep.contains(week3.fileName()));
        assertFalse(keep.contains(newestFirst.get(14).fileName()), "the oldest copy of today goes");
    }

    @Test
    void keepsOnlyTheNewestCopyOfAnOlderWeek() {
        BackupInfo today = copy(NOW);
        BackupInfo lastWeekNewer = copy(NOW.minusWeeks(1).plusDays(2));
        BackupInfo lastWeekOlder = copy(NOW.minusWeeks(1));

        Set<String> keep = BackupService.toKeep(List.of(today, lastWeekNewer, lastWeekOlder), 1, 8);

        assertEquals(Set.of(today.fileName(), lastWeekNewer.fileName()), keep);
    }

    @Test
    void weeksBeyondTheLimitGo() {
        List<BackupInfo> newestFirst = new ArrayList<>();
        for (int week = 0; week < 12; week++) {
            newestFirst.add(copy(NOW.minusWeeks(week)));
        }

        Set<String> keep = BackupService.toKeep(newestFirst, 1, 8);

        assertEquals(8, keep.size());
        assertFalse(keep.contains(newestFirst.get(8).fileName()));
    }
}

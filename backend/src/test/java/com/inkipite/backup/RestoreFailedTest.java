package com.inkipite.backup;

import com.inkipite.shared.exception.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.http.ProblemDetail;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** a restore that stopped half way tells the page which copy holds the state from before */
class RestoreFailedTest {

    @Test
    void theSafetyCopyIsNamedInTheAnswer() {
        ProblemDetail problem = new GlobalExceptionHandler()
                .handleRestoreFailed(new RestoreFailedException("inkipite-2027-01-02_18-03-12.zip", new RuntimeException()));
        assertEquals(500, problem.getStatus());
        assertEquals("inkipite-2027-01-02_18-03-12.zip", problem.getProperties().get("safetyCopy"));
    }
}

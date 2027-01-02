package com.inkipite.backup;

/**
 * A restore that stopped after something was already changed: the books may be half restored. The
 * safety copy made just before holds the state from before, so the person is told its name and can
 * restore it, rather than being told that nothing changed.
 */
public class RestoreFailedException extends RuntimeException {

    private final String safetyCopy;

    public RestoreFailedException(String safetyCopy, Throwable cause) {
        super("Restore failed; the previous state is in " + safetyCopy, cause);
        this.safetyCopy = safetyCopy;
    }

    public String safetyCopy() {
        return safetyCopy;
    }
}

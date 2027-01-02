package com.inkipite.lock;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseCookie;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * GET says whether a password is set and whether this browser is in; open, close, set, change and
 * remove. Setting, changing and removing need the browser to be in already (LockFilter) and the
 * current password as well, so a page left open does not let anyone change it.
 */
@RestController
public class LockController {

    private final LockService lock;

    public LockController(LockService lock) {
        this.lock = lock;
    }

    public record LockInfo(boolean password, boolean open) {
    }

    public record OpenRequest(String password) {
    }

    public record SetRequest(String current, String password) {
    }

    public record RemoveRequest(String current) {
    }

    @GetMapping("/api/v1/lock")
    public LockInfo info(HttpServletRequest request) {
        return new LockInfo(lock.isSet(), !lock.isSet() || lock.isOpen(LockFilter.keyOf(request)));
    }

    @PostMapping("/api/v1/lock/open")
    public LockInfo open(@RequestBody OpenRequest body, HttpServletResponse response) {
        if (lock.isSet()) {
            giveKey(response, lock.open(body.password()));
        }
        return new LockInfo(lock.isSet(), true);
    }

    @PostMapping("/api/v1/lock/close")
    public LockInfo close(HttpServletRequest request, HttpServletResponse response) {
        lock.close(LockFilter.keyOf(request));
        giveKey(response, null);
        return new LockInfo(lock.isSet(), !lock.isSet());
    }

    @PutMapping("/api/v1/lock")
    public LockInfo set(@RequestBody SetRequest body, HttpServletResponse response) {
        giveKey(response, lock.setPassword(body.current(), body.password()));
        return new LockInfo(true, true);
    }

    @PostMapping("/api/v1/lock/remove")
    public LockInfo remove(@RequestBody RemoveRequest body, HttpServletResponse response) {
        lock.remove(body.current());
        giveKey(response, null);
        return new LockInfo(false, true);
    }

    @ExceptionHandler(LockService.WrongPasswordException.class)
    ProblemDetail wrong(LockService.WrongPasswordException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, e.getMessage());
    }

    @ExceptionHandler(LockService.TooManyTriesException.class)
    ProblemDetail tooMany(LockService.TooManyTriesException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, e.getMessage());
    }

    /**
     * The key lives in a cookie the page's scripts cannot read (HttpOnly) and that the browser sends
     * only to Inkipite's own pages (SameSite=Strict); pictures in &lt;img&gt; get it too. No expiry
     * date: it is gone when the browser closes, and the server forgets it after half an hour unused.
     */
    private static void giveKey(HttpServletResponse response, String key) {
        ResponseCookie cookie = ResponseCookie.from(LockFilter.COOKIE, key == null ? "" : key)
                .path("/").httpOnly(true).sameSite("Strict")
                .maxAge(key == null ? 0 : -1)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}

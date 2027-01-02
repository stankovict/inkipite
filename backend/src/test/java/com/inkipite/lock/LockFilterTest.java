package com.inkipite.lock;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** with a password, the API answers only with the key; without one, everything is as before */
@SpringBootTest
@AutoConfigureMockMvc
class LockFilterTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private LockService lock;

    @BeforeEach
    void setUp() {
        lock.wrongPause = 0;
    }

    @AfterEach
    void takeThePasswordOff() {
        if (lock.isSet()) {
            lock.remove("tajna");
        }
    }

    @Test
    void withoutAPasswordTheBooksAreOpen() throws Exception {
        mvc.perform(get("/api/v1/projects")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/lock")).andExpect(jsonPath("$.password").value(false)).andExpect(jsonPath("$.open").value(true));
    }

    @Test
    void withAPasswordOnlyTheKeyOpensTheBooks() throws Exception {
        lock.setPassword(null, "tajna");

        mvc.perform(get("/api/v1/projects")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/images/00000000-0000-0000-0000-000000000000")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/lock")).andExpect(jsonPath("$.password").value(true)).andExpect(jsonPath("$.open").value(false));
        // the launcher can still tell it is Inkipite
        mvc.perform(get("/api/v1/ping")).andExpect(status().isOk());

        mvc.perform(post("/api/v1/lock/open").contentType(MediaType.APPLICATION_JSON).content("{\"password\":\"nije\"}"))
                .andExpect(status().isForbidden());
        MvcResult opened = mvc.perform(post("/api/v1/lock/open").contentType(MediaType.APPLICATION_JSON).content("{\"password\":\"tajna\"}"))
                .andExpect(status().isOk()).andReturn();
        String header = opened.getResponse().getHeader("Set-Cookie");
        assertTrue(header.contains("HttpOnly") && header.contains("SameSite=Strict"), header);
        Cookie key = opened.getResponse().getCookie(LockFilter.COOKIE);

        mvc.perform(get("/api/v1/projects").cookie(key)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/projects").cookie(new Cookie(LockFilter.COOKIE, "made-up"))).andExpect(status().isUnauthorized());

        // a page left open cannot take the password off without it
        mvc.perform(post("/api/v1/lock/remove").cookie(key).contentType(MediaType.APPLICATION_JSON).content("{\"current\":\"nije\"}"))
                .andExpect(status().isForbidden());

        mvc.perform(post("/api/v1/lock/close").cookie(key)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/projects").cookie(key)).andExpect(status().isUnauthorized());
    }
}

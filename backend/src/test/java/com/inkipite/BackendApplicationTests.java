package com.inkipite;

import com.inkipite.backup.StartupBackup;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;

import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Starts the whole app on an empty in-memory database: every Flyway migration runs from V1,
 * and Hibernate checks that the entities match the tables they built.
 */
@SpringBootTest
class BackendApplicationTests {

	@Value("${spring.datasource.url}")
	private String databaseUrl;

	@Value("${inkipite.media-dir}")
	private String mediaDir;

	@Autowired
	private ApplicationContext context;

	@Test
	void contextLoads() {
	}

	/** a guard: if the test settings ever go missing, stop before anything touches real books */
	@Test
	void neverUsesTheRealLibrary() {
		assertTrue(databaseUrl.startsWith("jdbc:h2:mem:"), "tests must use an in-memory database, not " + databaseUrl);
		assertTrue(mediaDir.contains("inkipite-test"), "tests must not use the real media folder: " + mediaDir);
		assertTrue(context.getBeansOfType(StartupBackup.class).isEmpty(), "tests must not make backups at start-up");
	}

}

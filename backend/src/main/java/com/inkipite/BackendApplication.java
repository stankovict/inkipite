package com.inkipite;

import java.nio.file.Path;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class BackendApplication {

	// H2 can be made to load any Java class by name (ENGINE, TRIGGER, CREATE ALIAS FOR); Inkipite needs none
	// of its own, so only H2's classes are allowed. A second wall behind the copy check, should it ever miss
	// something. Set when the class loads rather than in main, so the tests (which start from this class's
	// configuration, not from main) run with the same wall.
	static {
		System.setProperty("h2.allowedClasses", "org.h2.*");
	}

	public static void main(String[] args) {
		// before anything opens the data folder
		OldFolder.moveIn(Path.of(System.getProperty("user.home")));
		SpringApplication.run(BackendApplication.class, args);
	}

}

package com.inkipite;

import java.nio.file.Path;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class BackendApplication {

	public static void main(String[] args) {
		// before anything opens the data folder
		OldFolder.moveIn(Path.of(System.getProperty("user.home")));
		SpringApplication.run(BackendApplication.class, args);
	}

}

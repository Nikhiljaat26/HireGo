package com.hireai.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@org.springframework.scheduling.annotation.EnableScheduling
@SpringBootApplication
public class HireAiApplication {

	public static void main(String[] args) {
		SpringApplication.run(HireAiApplication.class, args);
	}

}

package com.hireai.backend.controller;

import java.util.Map;

import org.bson.Document;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HomeController {

    private final MongoTemplate mongoTemplate;

    public HomeController(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    @GetMapping("/")
    public Map<String, String> home() {
        return Map.of(
            "application", "HireGo",
            "message", "Welcome to HireGo Backend",
            "status", "UP"
        );
    }

    @GetMapping("/api/health")
    public Map<String, String> health() {
        try {
            mongoTemplate.executeCommand(new Document("ping", 1));

            return Map.of(
                "application", "HireGo",
                "status", "UP",
                "mongodb", "CONNECTED"
            );
        } catch (Exception e) {
            return Map.of(
                "application", "HireGo",
                "status", "DEGRADED",
                "mongodb", "DISCONNECTED"
            );
        }
    }
}

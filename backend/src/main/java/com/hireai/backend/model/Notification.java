package com.hireai.backend.model;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "notifications")
public class Notification {
    @Id public String id;
    @Indexed public String email;
    public String message;
    public boolean read;
    public Instant createdAt = Instant.now();
}

package com.hireai.backend.model;

import java.time.Instant;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "assessmentQuestions")
public class CustomQuestion {
    @Id public String id;
    @Indexed public String skill;
    public String text, correct, createdBy, explanation;
    public String level = "Intermediate"; // Beginner | Intermediate | Advanced
    public List<String> wrong;
    public Instant createdAt = Instant.now();
}

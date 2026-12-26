package com.hireai.backend.model;

import java.time.Instant;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "assessmentAttempts")
public class AssessmentAttempt {
    public static class Q { public String id, text, correct, explanation; public List<String> options; }

    @Id public String id;
    @Indexed public String candidateEmail;
    public String skill, difficulty = "Standard";
    public String status = "IN_PROGRESS"; // IN_PROGRESS | SUBMITTED | TIMED_OUT
    public List<Q> questions;             // answer key stays on the server
    public Instant startedAt, expiresAt, submittedAt;
    public int total, correct, percent;
    public String source;                     // "AI" or "Question bank"
    public java.util.Map<String, String> answers;
}

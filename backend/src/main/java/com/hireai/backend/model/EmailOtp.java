package com.hireai.backend.model;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "emailOtps")
public class EmailOtp {
    @Id public String email;
    public String hash;
    public Instant expiresAt, lastSentAt;
    public int attempts;
}

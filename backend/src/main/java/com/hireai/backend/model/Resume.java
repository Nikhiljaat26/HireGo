package com.hireai.backend.model;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "resumes")
public class Resume {
    @Id public String email;
    public String fileName, storedName, contentType;
    public long size;
    public Instant uploadedAt;
}

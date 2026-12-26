package com.hireai.backend.model;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "auditLogs")
public class AuditLog {
    @Id public String id;
    public String actor, action, target;
    @Indexed public Instant at = Instant.now();
}

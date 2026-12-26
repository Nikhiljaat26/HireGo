package com.hireai.backend.model;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "jobApplications")
@CompoundIndex(name = "job_candidate_unique", def = "{'jobId':1,'candidateEmail':1}", unique = true)
public class JobApplication {
    @Id public String id;
    public String jobId, candidateEmail;
    @Indexed public String status = "Applied";
    public Instant appliedAt = Instant.now(), interviewAt;
    public String interviewNote;
}

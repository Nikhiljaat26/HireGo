package com.hireai.backend.model;

import java.time.Instant;
import java.util.Map;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "jobs")
public class Job {
    @Id public String id;
    @Indexed public String recruiterEmail;
    public String title, companyName, description, location, workMode, employmentType, education;
    public String salaryRange;
    public Integer minExperience, maxExperience, openings;
    /** skill name -> minimum verified score (0-100) */
    public Map<String, Integer> requiredSkills = Map.of();
    public Instant publishedAt;
    @Indexed public Instant expiresAt;
    public boolean reminded;
    @Indexed public String status = "ACTIVE"; // ACTIVE | EXPIRED
}

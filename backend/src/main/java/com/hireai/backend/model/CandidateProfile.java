package com.hireai.backend.model;

import java.time.Instant;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "candidateProfiles")
public class CandidateProfile {
    @Id public String email;
    public String phone, city, state, college, degree, branch, graduationYear, cgpa,
        experienceYears, linkedin, github, portfolio, about;
    public List<String> skills = List.of();
    public Instant updatedAt;
    public int completion; // 0-100, computed by the server

    public int calcCompletion() {
        String[] f = {phone, city, state, college, degree, branch, graduationYear, cgpa, linkedin, about};
        int n = 0;
        for (String s : f) if (s != null && !s.isBlank()) n++;
        if (skills != null && !skills.isEmpty()) n++;
        if (github != null && !github.isBlank() || portfolio != null && !portfolio.isBlank()) n++;
        return Math.round(n * 100f / 12);
    }
}

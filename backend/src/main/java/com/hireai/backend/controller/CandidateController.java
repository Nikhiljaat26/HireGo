package com.hireai.backend.controller;

import java.time.Instant;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.hireai.backend.model.CandidateProfile;
import com.hireai.backend.model.SkillScore;
import com.hireai.backend.repository.CandidateProfileRepository;
import com.hireai.backend.repository.SkillScoreRepository;
import com.hireai.backend.service.AssessmentService;

@RestController
@RequestMapping("/api/v1/candidate")
public class CandidateController {
    private final CandidateProfileRepository profiles;
    private final SkillScoreRepository scores;
    private final AssessmentService assess;

    public CandidateController(CandidateProfileRepository p, SkillScoreRepository s, AssessmentService a) {
        profiles = p; scores = s; assess = a;
    }

    @GetMapping("/profile")
    public CandidateProfile profile(Authentication a) {
        CandidateProfile p = profiles.findById(a.getName()).orElseGet(CandidateProfile::new);
        p.email = a.getName(); p.completion = p.calcCompletion();
        return p;
    }

    @PutMapping("/profile")
    public CandidateProfile save(Authentication a, @RequestBody CandidateProfile in) {
        in.email = a.getName(); // always the logged-in candidate, never taken from the request
        if (in.skills == null) in.skills = List.of();
        if (in.skills.size() > 50) in.skills = in.skills.subList(0, 50);
        in.phone = cap(in.phone, 30); in.city = cap(in.city, 100); in.state = cap(in.state, 100); in.college = cap(in.college, 200);
        in.degree = cap(in.degree, 100); in.branch = cap(in.branch, 100); in.graduationYear = cap(in.graduationYear, 10);
        in.cgpa = cap(in.cgpa, 10); in.experienceYears = cap(in.experienceYears, 10); in.linkedin = cap(in.linkedin, 300);
        in.github = cap(in.github, 300); in.portfolio = cap(in.portfolio, 300); in.about = cap(in.about, 2000);
        in.updatedAt = Instant.now(); in.completion = in.calcCompletion();
        return profiles.save(in);
    }

    @GetMapping("/skills")
    public Object skillScores(Authentication a) { return scores.findByCandidateEmail(a.getName()).stream().map(SkillScore::view).toList(); }

    @GetMapping("/assessments/skills")
    public Object skills() { return assess.skills(); }

    @PostMapping("/assessments/start")
    public Map<String, Object> start(Authentication a, @RequestBody Map<String, String> b) { return assess.start(a.getName(), b.get("skill"), b.get("level")); }

    @PostMapping("/assessments/{id}/submit")
    public Map<String, Object> submit(Authentication a, @PathVariable String id, @RequestBody Map<String, Map<String, String>> b) {
        return assess.submit(a.getName(), id, b.get("answers"));
    }

    @GetMapping("/assessments/{id}/report")
    public Map<String, Object> report(Authentication a, @PathVariable String id) { return assess.report(a.getName(), id); }

    @GetMapping("/assessments/history")
    public Object history(Authentication a) { return assess.history(a.getName()); }

    private static String cap(String v, int n) { return v == null ? null : v.substring(0, Math.min(v.length(), n)); }
}

package com.hireai.backend.controller;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.hireai.backend.model.*;
import com.hireai.backend.repository.*;

@RestController
public class RecruiterCandidateController {
    private final JobApplicationRepository apps; private final JobRepository jobs; private final UserRepository users;
    private final CandidateProfileRepository profiles; private final SkillScoreRepository scores; private final ResumeRepository resumes;

    public RecruiterCandidateController(JobApplicationRepository a, JobRepository j, UserRepository u,
                                        CandidateProfileRepository p, SkillScoreRepository s, ResumeRepository r) {
        apps = a; jobs = j; users = u; profiles = p; scores = s; resumes = r;
    }

    /** A recruiter can only view people who applied to one of their own jobs. */
    @GetMapping("/api/v1/recruiter/applicants/{appId}/profile")
    public Map<String, Object> profile(Authentication a, @PathVariable String appId) {
        JobApplication app = apps.findById(appId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Not found"));
        Job job = jobs.findById(app.jobId).filter(j -> j.recruiterEmail.equals(a.getName()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Not found"));
        List<SkillScore> mine = scores.findByCandidateEmail(app.candidateEmail);
        List<Map<String, Object>> reqs = new ArrayList<>();
        for (var req : job.requiredSkills.entrySet()) {
            SkillScore best = mine.stream().filter(x -> x.skill.equals(req.getKey())).max(Comparator.comparingInt(SkillScore::effective)).orElse(null);
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("skill", req.getKey()); r.put("required", req.getValue()); r.put("level", best == null ? null : best.level);
            r.put("percent", best == null ? null : best.percent); r.put("effective", best == null ? 0 : best.effective());
            r.put("met", best != null && best.effective() >= req.getValue());
            reqs.add(r);
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", users.findByEmail(app.candidateEmail).map(User::getName).orElse(app.candidateEmail));
        m.put("email", app.candidateEmail);
        m.put("profile", profiles.findById(app.candidateEmail).orElse(null));
        m.put("skillScores", mine.stream().map(SkillScore::view).toList());
        m.put("requirements", reqs);
        m.put("jobTitle", job.title);
        m.put("hasResume", resumes.existsById(app.candidateEmail));
        return m;
    }
}

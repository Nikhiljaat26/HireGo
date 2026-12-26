package com.hireai.backend.controller;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.hireai.backend.model.*;
import com.hireai.backend.repository.*;

@RestController
@RequestMapping("/api/admin")
public class AdminViewController {
    private final UserRepository users; private final CandidateProfileRepository profiles; private final SkillScoreRepository scores;
    private final ResumeRepository resumes; private final JobApplicationRepository apps; private final JobRepository jobs;

    public AdminViewController(UserRepository u, CandidateProfileRepository p, SkillScoreRepository s,
                               ResumeRepository r, JobApplicationRepository a, JobRepository j) {
        users = u; profiles = p; scores = s; resumes = r; apps = a; jobs = j;
    }

    private User find(String id, String role) {
        return users.findById(id).filter(x -> role.equals(x.getRole()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Not found"));
    }

    @GetMapping("/candidates/{id}")
    public Map<String, Object> candidate(@PathVariable String id) {
        User u = find(id, "CANDIDATE");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", u.getName()); m.put("email", u.getEmail()); m.put("status", u.getApprovalStatus());
        m.put("emailVerified", !Boolean.FALSE.equals(u.getEmailVerified())); m.put("createdAt", u.getCreatedAt());
        m.put("profile", profiles.findById(u.getEmail()).orElse(null));
        m.put("skillScores", scores.findByCandidateEmail(u.getEmail()).stream().map(SkillScore::view).toList());
        m.put("resume", resumes.findById(u.getEmail()).orElse(null));
        List<Map<String, Object>> list = new ArrayList<>();
        for (JobApplication a : apps.findByCandidateEmailOrderByAppliedAtDesc(u.getEmail())) {
            Map<String, Object> x = new LinkedHashMap<>();
            x.put("job", jobs.findById(a.jobId).map(j -> j.title).orElse("(removed job)")); x.put("status", a.status); x.put("appliedAt", a.appliedAt);
            list.add(x);
        }
        m.put("applications", list);
        return m;
    }

    @GetMapping("/recruiters/{id}/overview")
    public Map<String, Object> recruiter(@PathVariable String id) {
        User u = find(id, "RECRUITER");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", u.getName()); m.put("email", u.getEmail()); m.put("company", u.getCompany()); m.put("phone", u.getPhone());
        m.put("status", u.getApprovalStatus()); m.put("emailVerified", !Boolean.FALSE.equals(u.getEmailVerified())); m.put("createdAt", u.getCreatedAt());
        List<Map<String, Object>> list = new ArrayList<>();
        for (Job j : jobs.findByRecruiterEmailOrderByPublishedAtDesc(u.getEmail())) {
            Map<String, Object> x = JobController.pub(j);
            x.put("applicants", apps.findByJobId(j.id).size());
            list.add(x);
        }
        m.put("jobs", list);
        return m;
    }
}

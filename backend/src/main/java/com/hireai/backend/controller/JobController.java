package com.hireai.backend.controller;

import java.util.List;
import java.util.Map;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.hireai.backend.model.*;
import com.hireai.backend.service.JobService;
import com.hireai.backend.service.JobService.*;

@RestController
public class JobController {
    private final JobService svc;
    public JobController(JobService svc) { this.svc = svc; }

    @GetMapping("/api/v1/public/jobs")
    public List<Map<String, Object>> publicJobs() { return svc.activeJobs().stream().map(JobController::pub).toList(); }

    @GetMapping("/api/v1/public/jobs/{id}")
    public Map<String, Object> publicJob(@PathVariable String id) { return pub(svc.job(id)); }

    /** Public view: never includes the recruiter's email. */
    static Map<String, Object> pub(Job j) {
        Map<String, Object> m = new java.util.LinkedHashMap<>();
        m.put("id", j.id); m.put("title", j.title); m.put("companyName", j.companyName); m.put("description", j.description);
        m.put("location", j.location); m.put("workMode", j.workMode); m.put("employmentType", j.employmentType);
        m.put("education", j.education); m.put("minExperience", j.minExperience); m.put("maxExperience", j.maxExperience);
        m.put("openings", j.openings); m.put("salaryRange", j.salaryRange); m.put("requiredSkills", j.requiredSkills);
        m.put("publishedAt", j.publishedAt); m.put("expiresAt", j.expiresAt); m.put("status", j.status);
        return m;
    }

    @PostMapping("/api/v1/recruiter/jobs")
    public Job create(Authentication a, @RequestBody JobRequest r) { return svc.publish(a.getName(), r); }

    @GetMapping("/api/v1/recruiter/jobs")
    public List<Job> myJobs(Authentication a) { return svc.recruiterJobs(a.getName()); }

    @GetMapping("/api/v1/recruiter/jobs/{id}/applicants")
    public List<Ranked> applicants(Authentication a, @PathVariable String id) { return svc.rankedApplicants(a.getName(), id); }

    @PatchMapping("/api/v1/recruiter/applications/{id}/status")
    public JobApplication status(Authentication a, @PathVariable String id, @RequestBody Map<String, String> body) {
        return svc.setStatus(a.getName(), id, body.get("status"));
    }

    @PostMapping("/api/v1/recruiter/applications/{id}/interview")
    public JobApplication interview(Authentication a, @PathVariable String id, @RequestBody Map<String, String> b) {
        return svc.schedule(a.getName(), id, java.time.Instant.parse(b.get("at")), b.get("note"));
    }

    @GetMapping("/api/v1/recruiter/summary")
    public Map<String, Object> summary(Authentication a) { return svc.recruiterSummary(a.getName()); }

    @PutMapping("/api/v1/recruiter/jobs/{id}")
    public Job edit(Authentication a, @PathVariable String id, @RequestBody JobRequest r) { return svc.update(a.getName(), id, r); }

    @GetMapping("/api/v1/candidate/jobs/{id}/eligibility")
    public Map<String, Object> eligibility(Authentication a, @PathVariable String id) {
        List<String> u = svc.unmet(a.getName(), svc.job(id));
        return Map.of("eligible", u.isEmpty(), "reasons", u);
    }

    @PostMapping("/api/v1/candidate/applications")
    public JobApplication apply(Authentication a, @RequestBody Map<String, String> body) { return svc.apply(a.getName(), body.get("jobId")); }

    @GetMapping("/api/v1/candidate/applications")
    public List<JobApplication> mine(Authentication a) { return svc.myApplications(a.getName()); }

    @PostMapping("/api/v1/candidate/applications/{id}/withdraw")
    public JobApplication withdraw(Authentication a, @PathVariable String id) { return svc.withdraw(a.getName(), id); }
}

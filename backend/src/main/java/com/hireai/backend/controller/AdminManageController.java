package com.hireai.backend.controller;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.hireai.backend.model.*;
import com.hireai.backend.repository.*;
import com.hireai.backend.service.AuditService;

@RestController
@RequestMapping("/api/admin")
public class AdminManageController {
    private final UserRepository users; private final JobRepository jobs; private final AssessmentAttemptRepository attempts;
    private final AuditService audit;
    public AdminManageController(UserRepository u, JobRepository j, AssessmentAttemptRepository a, AuditService au) { users = u; jobs = j; attempts = a; audit = au; }

    @GetMapping("/users")
    public List<Map<String, Object>> list(@RequestParam String role) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (User u : users.findAll()) {
            if (!u.getRole().equals(role.toUpperCase()) || "ADMIN".equals(u.getRole())) continue; // password is never returned
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", u.getId()); m.put("name", u.getName()); m.put("email", u.getEmail()); m.put("company", u.getCompany());
            m.put("phone", u.getPhone()); m.put("emailVerified", !Boolean.FALSE.equals(u.getEmailVerified())); m.put("status", u.getApprovalStatus()); m.put("createdAt", u.getCreatedAt());
            out.add(m);
        }
        return out;
    }

    @PostMapping("/users/{id}/status")
    public Map<String, String> setStatus(org.springframework.security.core.Authentication auth, @PathVariable String id, @RequestBody Map<String, String> b) {
        User u = users.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        String s = b.get("status");
        if ("ADMIN".equals(u.getRole()) || !("SUSPENDED".equals(s) || "APPROVED".equals(s)))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Not allowed");
        if ("APPROVED".equals(s) && "RECRUITER".equals(u.getRole()) && "PENDING".equals(u.getApprovalStatus()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use approve for pending applications");
        u.setApprovalStatus(s); users.save(u);
        audit.log(auth.getName(), "USER_" + s, u.getEmail());
        return Map.of("message", "Updated");
    }

    @GetMapping("/jobs")
    public List<Job> allJobs() { return jobs.findAll(); }

    @DeleteMapping("/jobs/{id}")
    public Map<String, String> removeJob(org.springframework.security.core.Authentication auth, @PathVariable String id) {
        jobs.deleteById(id); audit.log(auth.getName(), "JOB_REMOVED", id); return Map.of("message", "Removed");
    }

    @GetMapping("/assessments/summary")
    public List<Map<String, Object>> summary() {
        Map<String, List<AssessmentAttempt>> by = new TreeMap<>();
        for (AssessmentAttempt a : attempts.findAll()) if (!"IN_PROGRESS".equals(a.status)) by.computeIfAbsent(a.skill, k -> new ArrayList<>()).add(a);
        List<Map<String, Object>> out = new ArrayList<>();
        by.forEach((k, v) -> out.add(Map.of("skill", k, "attempts", v.size(),
            "averagePercent", Math.round(v.stream().mapToInt(x -> x.percent).average().orElse(0)))));
        return out;
    }
}

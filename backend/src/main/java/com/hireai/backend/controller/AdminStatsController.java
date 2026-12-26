package com.hireai.backend.controller;

import java.time.Instant;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import com.hireai.backend.repository.*;

@RestController
public class AdminStatsController {
    private final UserRepository users; private final JobRepository jobs;
    private final JobApplicationRepository apps; private final AssessmentAttemptRepository attempts;
    public AdminStatsController(UserRepository u, JobRepository j, JobApplicationRepository a, AssessmentAttemptRepository t) {
        users = u; jobs = j; apps = a; attempts = t;
    }

    @GetMapping("/api/admin/stats")
    public Map<String, Object> stats() {
        long active = jobs.findByStatusAndExpiresAtAfterOrderByPublishedAtDesc("ACTIVE", Instant.now()).size();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("candidates", users.countByRole("CANDIDATE"));
        m.put("recruiters", users.countByRoleAndApprovalStatus("RECRUITER", "APPROVED"));
        m.put("pendingRecruiters", users.countByRoleAndApprovalStatus("RECRUITER", "PENDING"));
        m.put("rejectedRecruiters", users.countByRoleAndApprovalStatus("RECRUITER", "REJECTED"));
        m.put("activeJobs", active); m.put("expiredJobs", jobs.count() - active);
        m.put("applications", apps.count());
        m.put("assessmentsCompleted", attempts.count() - attempts.countByStatus("IN_PROGRESS"));
        return m;
    }
}

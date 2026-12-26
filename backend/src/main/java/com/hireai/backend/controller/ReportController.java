package com.hireai.backend.controller;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import com.hireai.backend.model.*;
import com.hireai.backend.repository.*;

@RestController
public class ReportController {
    private final UserRepository users; private final JobApplicationRepository apps;
    private final JobRepository jobs; private final AssessmentAttemptRepository attempts;

    public ReportController(UserRepository u, JobApplicationRepository a, JobRepository j, AssessmentAttemptRepository t) {
        users = u; apps = a; jobs = j; attempts = t;
    }

    private static void add(int[] arr, LocalDate d, LocalDate from, int n) {
        if (d == null) return;
        long i = ChronoUnit.DAYS.between(from, d);
        if (i >= 0 && i < n) arr[(int) i]++;
    }

    @GetMapping("/api/admin/reports")
    public Map<String, Object> report(@RequestParam(defaultValue = "30") int days) {
        int n = Math.max(1, Math.min(365, days));
        ZoneId z = ZoneId.systemDefault();
        LocalDate from = LocalDate.now(z).minusDays(n - 1L);
        List<String> labels = new ArrayList<>();
        for (int i = 0; i < n; i++) labels.add(from.plusDays(i).toString());
        int[] cand = new int[n], rec = new int[n], ap = new int[n], jb = new int[n], as = new int[n];
        Map<String, Long> recStatus = new LinkedHashMap<>();
        for (User u : users.findAll()) {
            LocalDate d = u.getCreatedAt() == null ? null : u.getCreatedAt().toLocalDate();
            if ("CANDIDATE".equals(u.getRole())) add(cand, d, from, n);
            if ("RECRUITER".equals(u.getRole())) { add(rec, d, from, n); recStatus.merge(u.getApprovalStatus(), 1L, Long::sum); }
        }
        Map<String, Long> funnel = new LinkedHashMap<>();
        for (String s : List.of("Applied", "Under Review", "Shortlisted", "Interview Scheduled", "Selected", "Rejected", "Withdrawn")) funnel.put(s, 0L);
        for (JobApplication a : apps.findAll()) {
            add(ap, a.appliedAt == null ? null : a.appliedAt.atZone(z).toLocalDate(), from, n);
            funnel.merge(a.status, 1L, Long::sum);
        }
        for (Job j : jobs.findAll()) add(jb, j.publishedAt == null ? null : j.publishedAt.atZone(z).toLocalDate(), from, n);
        for (AssessmentAttempt t : attempts.findAll())
            if (!"IN_PROGRESS".equals(t.status) && t.submittedAt != null) add(as, t.submittedAt.atZone(z).toLocalDate(), from, n);
        Map<String, Object> series = new LinkedHashMap<>();
        series.put("Candidate registrations", Arrays.stream(cand).boxed().toList());
        series.put("Recruiter registrations", Arrays.stream(rec).boxed().toList());
        series.put("Job applications", Arrays.stream(ap).boxed().toList());
        series.put("Jobs posted", Arrays.stream(jb).boxed().toList());
        series.put("Assessments completed", Arrays.stream(as).boxed().toList());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("days", labels); out.put("series", series); out.put("funnel", funnel); out.put("recruitersByStatus", recStatus);
        return out;
    }
}

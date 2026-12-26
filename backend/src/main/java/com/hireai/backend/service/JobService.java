package com.hireai.backend.service;

import java.time.Duration;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.hireai.backend.model.*;
import com.hireai.backend.repository.*;

@Service
public class JobService {
    public static final int MAX_DAYS = 10;
    public static final Set<String> STATUSES = Set.of("Under Review", "Shortlisted",
            "Interview Scheduled", "Selected", "Rejected");

    private final JobRepository jobs;
    private final JobApplicationRepository apps;
    private final SkillScoreRepository scores;
    private final UserRepository users;
    private final NotificationService notes;
    private final CandidateProfileRepository profiles;
    private final SettingsService settings;
    private final AuditService audit;

    public JobService(JobRepository j, JobApplicationRepository a, SkillScoreRepository s, UserRepository u,
            NotificationService n, CandidateProfileRepository pr, SettingsService st, AuditService au) {
        jobs = j;
        apps = a;
        scores = s;
        users = u;
        notes = n;
        profiles = pr;
        settings = st;
        audit = au;
    }

    public record JobRequest(String title, String description, String location, String workMode,
            String employmentType, String education, Integer minExperience, Integer maxExperience,
            Integer openings, Map<String, Integer> requiredSkills, Integer expiryDays, String salaryRange) {
    }

    public Job publish(String recruiterEmail, JobRequest r) {
        if (r.title() == null || r.title().isBlank())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Job title is required");
        int max = Math.min(MAX_DAYS, settings.get().jobMaxDays);
        int days = r.expiryDays() == null ? max : r.expiryDays();
        if (days < 1 || days > max)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Expiry must be between 1 and " + max + " days");
        User rec = users.findByEmail(recruiterEmail).orElseThrow();
        Job j = new Job();
        j.recruiterEmail = recruiterEmail;
        j.companyName = rec.getCompany();
        j.title = r.title().trim();
        j.description = r.description();
        j.location = r.location();
        j.workMode = r.workMode();
        j.employmentType = r.employmentType();
        j.education = r.education();
        j.salaryRange = r.salaryRange();
        j.minExperience = r.minExperience();
        j.maxExperience = r.maxExperience();
        j.openings = r.openings();
        j.requiredSkills = r.requiredSkills() == null ? Map.of() : r.requiredSkills();
        j.publishedAt = Instant.now();
        j.expiresAt = j.publishedAt.plus(Duration.ofDays(days)); // always <= 10 days from publication
        Job saved = jobs.save(j);
        audit.log(recruiterEmail, "JOB_PUBLISHED", saved.title);
        notifyMatches(saved);
        return saved;
    }

    public List<Job> activeJobs() {
        return jobs.findByStatusAndExpiresAtAfterOrderByPublishedAtDesc("ACTIVE", Instant.now());
    }

    public List<Job> recruiterJobs(String email) {
        return jobs.findByRecruiterEmailOrderByPublishedAtDesc(email);
    }

    /**
     * Backup for the API-level check: marks jobs EXPIRED once their time has
     * passed.
     */
    @Scheduled(fixedRate = 60_000)
    public void expireJobs() {
        for (Job j : jobs.findByStatusAndExpiresAtBefore("ACTIVE", Instant.now())) {
            j.status = "EXPIRED";
            jobs.save(j);
            notes.notify(j.recruiterEmail,
                    "Your job \"" + j.title + "\" has expired and no longer accepts applications");
        }
        Instant soon = Instant.now().plus(Duration.ofHours(24));
        for (Job j : jobs.findByStatusAndExpiresAtAfterOrderByPublishedAtDesc("ACTIVE", Instant.now())) {
            if (!j.reminded && j.expiresAt.isBefore(soon)) {
                j.reminded = true;
                jobs.save(j);
                notes.notify(j.recruiterEmail, "Your job \"" + j.title + "\" expires within 24 hours");
            }
        }
    }

    public JobApplication apply(String candidateEmail, String jobId) {
        Job j = jobs.findById(jobId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
        // Checked on every request so a delayed scheduler can never allow late
        // applications.
        if (!"ACTIVE".equals(j.status) || !j.expiresAt.isAfter(Instant.now()))
            throw new ResponseStatusException(HttpStatus.GONE,
                    "This job has expired and no longer accepts applications");
        if (apps.findByJobIdAndCandidateEmail(jobId, candidateEmail).isPresent())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You have already applied to this job");
        List<String> missing = unmet(candidateEmail, j);
        if (!missing.isEmpty())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not eligible: " + String.join("; ", missing));
        JobApplication a = new JobApplication();
        a.jobId = jobId;
        a.candidateEmail = candidateEmail;
        JobApplication saved = apps.save(a);
        notes.notify(j.recruiterEmail, "New application for " + j.title);
        return saved;
    }

    public List<JobApplication> myApplications(String email) {
        return apps.findByCandidateEmailOrderByAppliedAtDesc(email);
    }

    public JobApplication withdraw(String email, String appId) {
        JobApplication a = apps.findById(appId).filter(x -> x.candidateEmail.equals(email))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found"));
        a.status = "Withdrawn";
        return apps.save(a);
    }

    private Job ownedJob(String recruiterEmail, String jobId) {
        return jobs.findById(jobId).filter(j -> j.recruiterEmail.equals(recruiterEmail))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found")); // no IDOR
    }

    public record Ranked(String applicationId, String candidateName, String candidateEmail, String status,
            boolean eligible, int skillPoints, int educationPoints, int experiencePoints, int otherPoints,
            int totalOf100, Map<String, Integer> scores, List<String> missing, List<String> reasons,
            List<Map<String, Object>> assessments) {
    }

    private static double years(String s) {
        if (s == null)
            return 0;
        var m = java.util.regex.Pattern.compile("\\d+(\\.\\d+)?").matcher(s);
        return m.find() ? Double.parseDouble(m.group()) : 0;
    }

    /**
     * Weights: skills 60, education 15, experience 15, profile completeness 10.
     * Only people who applied are returned.
     */
    public List<Ranked> rankedApplicants(String recruiterEmail, String jobId) {
        Job j = ownedJob(recruiterEmail, jobId);
        List<Ranked> out = new ArrayList<>();
        for (JobApplication a : apps.findByJobId(jobId)) {
            if ("Withdrawn".equals(a.status))
                continue;
            Map<String, Integer> have = new HashMap<>();
            List<SkillScore> mine = scores.findByCandidateEmail(a.candidateEmail);
            mine.forEach(s -> have.merge(s.skill, s.effective(), Math::max));
            List<String> missing = new ArrayList<>();
            double sum = 0;
            for (var req : j.requiredSkills.entrySet()) {
                int got = have.getOrDefault(req.getKey(), 0);
                if (got < req.getValue())
                    missing.add(req.getKey() + " (needs " + req.getValue() + "%, has " + got + "%)");
                sum += Math.min(got / (double) Math.max(req.getValue(), 1), 1.0);
            }
            int skill = j.requiredSkills.isEmpty() ? 60 : (int) Math.round(60 * sum / j.requiredSkills.size());
            CandidateProfile p = profiles.findById(a.candidateEmail).orElse(null);
            List<String> why = new ArrayList<>();
            why.add("Skills " + skill + "/60");

            int edu;
            String req = j.education == null ? "" : j.education.trim();
            String deg = p == null || p.degree == null ? "" : p.degree.trim();
            if (req.isEmpty() || req.equalsIgnoreCase("any")) {
                edu = 15;
                why.add("Education 15/15 (no requirement)");
            } else if (deg.isEmpty()) {
                edu = 0;
                why.add("Education 0/15 (candidate has not added a degree)");
            } else if (deg.toLowerCase().contains(req.toLowerCase()) || req.toLowerCase().contains(deg.toLowerCase())) {
                edu = 15;
                why.add("Education 15/15 (" + deg + ")");
            } else {
                edu = 0;
                why.add("Education 0/15 (needs " + req + ", has " + deg + ")");
            }

            double yrs = years(p == null ? null : p.experienceYears);
            int min = j.minExperience == null ? 0 : j.minExperience, exp;
            if (yrs < min) {
                exp = (int) Math.round(15 * yrs / min);
                why.add("Experience " + exp + "/15 (" + yrs + " yrs, needs " + min + "+)");
            } else if (j.maxExperience != null && yrs > j.maxExperience) {
                exp = 10;
                why.add("Experience 10/15 (" + yrs + " yrs, above the " + j.maxExperience + " yr maximum)");
            } else {
                exp = 15;
                why.add("Experience 15/15 (" + yrs + " yrs)");
            }

            int other = p == null ? 0 : (int) Math.round(p.calcCompletion() / 10.0);
            why.add("Profile completeness " + other + "/10");

            List<Map<String, Object>> assessments = new ArrayList<>();
            for (var skillReq : j.requiredSkills.entrySet()) {
                SkillScore best = mine.stream().filter(x -> x.skill.equals(skillReq.getKey()))
                    .max(Comparator.comparingInt(x -> x.effective())).orElse(null);
                Map<String, Object> am = new LinkedHashMap<>();
                am.put("skill", skillReq.getKey());
                am.put("required", skillReq.getValue());
                am.put("level", best == null ? null : best.level);
                am.put("percent", best == null ? null : best.percent);
                am.put("effective", best == null ? 0 : best.effective());
                am.put("met", best != null && best.effective() >= skillReq.getValue());
                assessments.add(am);
            }
            String name = users.findByEmail(a.candidateEmail).map(User::getName).orElse(a.candidateEmail);
            out.add(new Ranked(a.id, name, a.candidateEmail, a.status, missing.isEmpty(), skill, edu, exp, other,
                    skill + edu + exp + other, have, missing, why, assessments));
        }
        out.sort(Comparator.comparing(Ranked::eligible).reversed().thenComparing(Ranked::totalOf100,
                Comparator.reverseOrder()));
        return out;
    }

    public JobApplication setStatus(String recruiterEmail, String appId, String status) {
        if (!STATUSES.contains(status))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid status");
        JobApplication a = apps.findById(appId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found"));
        Job j = ownedJob(recruiterEmail, a.jobId);
        a.status = status;
        notes.notify(a.candidateEmail, "Your application for " + j.title + " is now: " + status);
        audit.log(recruiterEmail, "APPLICATION_" + status.toUpperCase().replace(" ", "_"), j.title);
        return apps.save(a);
    }

    public JobApplication schedule(String recruiterEmail, String appId, Instant at, String note) {
        JobApplication a = apps.findById(appId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found"));
        Job j = ownedJob(recruiterEmail, a.jobId);
        if (at == null || at.isBefore(Instant.now()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a future date and time");
        a.interviewAt = at;
        a.interviewNote = note;
        a.status = "Interview Scheduled";
        notes.notify(a.candidateEmail, "Interview scheduled for " + j.title + " on " + at);
        return apps.save(a);
    }

    public Job job(String id) {
        return jobs.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
    }

    private static String yrs(double y) {
        return y == Math.floor(y) ? String.valueOf((int) y) : String.valueOf(y);
    }

    /**
     * Everything the job demands that this candidate does not meet yet. Empty list
     * = eligible to apply.
     */
    public List<String> unmet(String candidateEmail, Job j) {
        List<String> out = new ArrayList<>();
        Map<String, Integer> have = new HashMap<>();
        scores.findByCandidateEmail(candidateEmail).forEach(s -> have.merge(s.skill, s.effective(), Math::max));
        for (var r : j.requiredSkills.entrySet()) {
            int got = have.getOrDefault(r.getKey(), 0);
            if (got < r.getValue())
                out.add(r.getKey() + " needs " + r.getValue() + "% ("
                        + (have.containsKey(r.getKey()) ? "you have " + got + "%" : "you have no verified score")
                        + ")");
        }
        CandidateProfile p = profiles.findById(candidateEmail).orElse(null);
        String req = j.education == null ? "" : j.education.trim();
        if (!req.isEmpty() && !req.equalsIgnoreCase("any")) {
            String deg = p == null || p.degree == null ? "" : p.degree.trim();
            if (deg.isEmpty())
                out.add("Education: add your degree to your profile (needs " + req + ")");
            else if (!(deg.toLowerCase().contains(req.toLowerCase()) || req.toLowerCase().contains(deg.toLowerCase())))
                out.add("Education: needs " + req + ", your profile says " + deg);
        }
        double y = years(p == null ? null : p.experienceYears);
        if (j.minExperience != null && y < j.minExperience)
            out.add("Experience: needs at least " + j.minExperience + " years (you have " + yrs(y) + ")");
        if (j.maxExperience != null && y > j.maxExperience)
            out.add("Experience: this job accepts up to " + j.maxExperience + " years (you have " + yrs(y) + ")");
        return out;
    }

    /**
     * Recruiters can edit their job details. The 10-day expiry set at publication
     * never changes.
     */
    public Job update(String recruiterEmail, String id, JobRequest r) {
        Job j = ownedJob(recruiterEmail, id);
        if (r.title() == null || r.title().isBlank())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Job title is required");
        j.title = r.title().trim();
        j.description = r.description();
        j.location = r.location();
        j.workMode = r.workMode();
        j.employmentType = r.employmentType();
        j.education = r.education();
        j.salaryRange = r.salaryRange();
        j.minExperience = r.minExperience();
        j.maxExperience = r.maxExperience();
        j.openings = r.openings();
        if (r.requiredSkills() != null)
            j.requiredSkills = r.requiredSkills();
        audit.log(recruiterEmail, "JOB_EDITED", j.title);
        return jobs.save(j);
    }

    public Map<String, Object> recruiterSummary(String email) {
        List<Job> mine = jobs.findByRecruiterEmailOrderByPublishedAtDesc(email);
        long active = mine.stream().filter(j -> "ACTIVE".equals(j.status) && j.expiresAt.isAfter(Instant.now()))
                .count();
        int applicants = 0, shortlisted = 0;
        List<JobApplication> all = new ArrayList<>();
        Map<String, Job> byId = new HashMap<>();
        for (Job j : mine) {
            byId.put(j.id, j);
            for (JobApplication a : apps.findByJobId(j.id)) {
                if (!"Withdrawn".equals(a.status))
                    applicants++;
                if (List.of("Shortlisted", "Interview Scheduled", "Selected").contains(a.status))
                    shortlisted++;
                all.add(a);
            }
        }
        all.sort(Comparator.comparing((JobApplication a) -> a.appliedAt).reversed());
        List<Map<String, Object>> recent = new ArrayList<>();
        for (JobApplication a : all.subList(0, Math.min(5, all.size())))
            recent.add(
                    Map.of("candidate", users.findByEmail(a.candidateEmail).map(User::getName).orElse(a.candidateEmail),
                            "job", byId.get(a.jobId).title, "status", a.status, "at", a.appliedAt.toString()));
        Set<String> emails = new LinkedHashSet<>();
        for (JobApplication a : all)
            if (!"Withdrawn".equals(a.status))
                emails.add(a.candidateEmail);
        List<Map<String, Object>> top = new ArrayList<>();
        for (String e : emails)
            for (SkillScore s : scores.findByCandidateEmail(e)) {
                Map<String, Object> t = new LinkedHashMap<>();
                t.put("candidate", users.findByEmail(e).map(User::getName).orElse(e));
                t.put("skill", s.skill);
                t.put("level", s.level);
                t.put("percent", s.percent);
                t.put("effective", s.effective());
                top.add(t);
            }
        top.sort(Comparator.comparingInt((Map<String, Object> t) -> (Integer) t.get("effective")).reversed());
        return Map.of("activeJobs", active, "applicants", applicants, "shortlisted", shortlisted, "recent", recent,
                "topAssessed", top.subList(0, Math.min(6, top.size())));
    }

    /**
     * Tells candidates who already meet every requirement about the new job (at
     * most 500).
     */
    private void notifyMatches(Job j) {
        try {
            int sent = 0;
            for (User u : users.findAll()) {
                if (sent >= 500)
                    break;
                if (!"CANDIDATE".equals(u.getRole()) || Boolean.FALSE.equals(u.getEmailVerified())
                        || "SUSPENDED".equals(u.getApprovalStatus()))
                    continue;
                if (unmet(u.getEmail(), j).isEmpty()) {
                    notes.notify(u.getEmail(), "New job that matches your skills: " + j.title
                            + (j.companyName == null ? "" : " at " + j.companyName));
                    sent++;
                }
            }
        } catch (RuntimeException ignored) {
            /* a notification problem must never stop a job from being published */ }
    }
}

package com.hireai.backend.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.hireai.backend.model.*;
import com.hireai.backend.repository.*;

/** Deletes a candidate or recruiter account together with the data that belongs to it. */
@Service
public class AccountService {
    private static final Path DIR = Path.of(System.getProperty("user.dir"), "uploads", "resumes");
    private final UserRepository users; private final CandidateProfileRepository profiles; private final ResumeRepository resumes;
    private final JobApplicationRepository apps; private final JobRepository jobs; private final SkillScoreRepository scores;
    private final AssessmentAttemptRepository attempts; private final NotificationRepository notifications;
    private final EmailOtpRepository otps; private final AuditService audit;

    public AccountService(UserRepository u, CandidateProfileRepository p, ResumeRepository r, JobApplicationRepository a, JobRepository j,
                          SkillScoreRepository s, AssessmentAttemptRepository t, NotificationRepository n, EmailOtpRepository o, AuditService au) {
        users = u; profiles = p; resumes = r; apps = a; jobs = j; scores = s; attempts = t; notifications = n; otps = o; audit = au;
    }

    public void delete(User u, String actor) {
        if ("ADMIN".equals(u.getRole())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Admin accounts cannot be deleted here");
        String email = u.getEmail();
        if ("RECRUITER".equals(u.getRole())) {
            for (Job j : jobs.findByRecruiterEmailOrderByPublishedAtDesc(email)) { apps.deleteByJobId(j.id); jobs.delete(j); }
        } else {
            apps.deleteByCandidateEmail(email); scores.deleteByCandidateEmail(email); attempts.deleteByCandidateEmail(email);
            profiles.deleteById(email);
            resumes.findById(email).ifPresent(r -> {
                try { Files.deleteIfExists(DIR.resolve(r.storedName)); } catch (IOException ignored) { /* file already gone */ }
                resumes.delete(r);
            });
        }
        notifications.deleteByEmail(email); otps.deleteById("verify:" + email); otps.deleteById("reset:" + email);
        users.delete(u);
        audit.log(actor, "ACCOUNT_DELETED", email + " (" + u.getRole() + ")");
    }
}

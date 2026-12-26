package com.hireai.backend.service;

import org.springframework.stereotype.Service;
import com.hireai.backend.model.PlatformSettings;
import com.hireai.backend.repository.PlatformSettingsRepository;

@Service
public class SettingsService {
    private final PlatformSettingsRepository repo;
    public SettingsService(PlatformSettingsRepository repo) { this.repo = repo; }

    public PlatformSettings get() { return repo.findById("default").orElseGet(PlatformSettings::new); }

    public PlatformSettings save(PlatformSettings in) {
        PlatformSettings s = new PlatformSettings();
        s.siteName = cap(in.siteName, 80).isBlank() ? "HireGo" : cap(in.siteName, 80);
        s.supportEmail = cap(in.supportEmail, 120); s.announcement = cap(in.announcement, 500);
        s.jobMaxDays = Math.max(1, Math.min(10, in.jobMaxDays));           // platform rule: never more than 10 days
        s.assessmentMinutes = Math.max(5, Math.min(120, in.assessmentMinutes));
        s.questionCount = Math.max(20, Math.min(50, in.questionCount));
        s.registrationOpen = in.registrationOpen;
        s.assessmentMode = "AUTO".equals(in.assessmentMode) ? "AUTO" : "MANUAL";
        s.questionsSeeded = get().questionsSeeded;
        return repo.save(s);
    }

    private static String cap(String v, int n) { return v == null ? "" : v.trim().substring(0, Math.min(v.trim().length(), n)); }
    public void markSeeded() { PlatformSettings s = get(); s.questionsSeeded = true; repo.save(s); }
    public void setAssessmentMode(String mode) { PlatformSettings s = get(); s.assessmentMode = "AUTO".equals(mode) ? "AUTO" : "MANUAL"; repo.save(s); }
}

package com.hireai.backend.controller;

import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.hireai.backend.model.*;
import com.hireai.backend.repository.AuditLogRepository;
import com.hireai.backend.service.*;

@RestController
public class AdminSettingsController {
    private final SettingsService settings; private final AuditService audit; private final AuditLogRepository logs;
    public AdminSettingsController(SettingsService s, AuditService a, AuditLogRepository l) { settings = s; audit = a; logs = l; }

    @GetMapping("/api/v1/public/settings")
    public Map<String, Object> publicSettings() {
        PlatformSettings s = settings.get();
        return Map.of("siteName", s.siteName, "announcement", s.announcement, "registrationOpen", s.registrationOpen);
    }

    @GetMapping("/api/admin/settings")
    public PlatformSettings get() { return settings.get(); }

    @PutMapping("/api/admin/settings")
    public PlatformSettings save(Authentication a, @RequestBody PlatformSettings in) {
        PlatformSettings s = settings.save(in);
        audit.log(a.getName(), "SETTINGS_UPDATED", "platform");
        return s;
    }

    @GetMapping("/api/admin/audit")
    public List<AuditLog> audit() { return logs.findTop200ByOrderByAtDesc(); }
}

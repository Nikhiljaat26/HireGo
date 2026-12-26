package com.hireai.backend.controller;

import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.hireai.backend.service.*;

@RestController
@RequestMapping("/api/admin/assessments")
public class AdminAssessmentController {
    private final AssessmentService svc; private final AuditService audit;
    public AdminAssessmentController(AssessmentService s, AuditService a) { svc = s; audit = a; }

    @GetMapping("/config")
    public Map<String, Object> config() { return svc.config(); }

    @PutMapping("/default-mode")
    public Map<String, String> defaultMode(Authentication a, @RequestBody Map<String, String> b) {
        svc.setDefaultMode(b.get("mode")); audit.log(a.getName(), "ASSESSMENT_DEFAULT_MODE", b.get("mode"));
        return Map.of("message", "Saved");
    }

    @SuppressWarnings("unchecked")
    @PutMapping("/skill-settings")
    public Map<String, String> skillSettings(Authentication a, @RequestBody Map<String, Object> b) {
        svc.saveSkillSetting((String) b.get("skill"), (String) b.get("mode"), (List<String>) b.get("levels"));
        audit.log(a.getName(), "SKILL_SETTINGS_SAVED", String.valueOf(b.get("skill")));
        return Map.of("message", "Saved");
    }

    @PostMapping("/generate")
    public Map<String, Object> generate(Authentication a, @RequestBody Map<String, Object> b) {
        Map<String, Object> r = svc.adminGenerate((String) b.get("skill"), (String) b.get("level"), b.get("count") instanceof Number n ? n.intValue() : 20);
        audit.log(a.getName(), "AI_QUESTIONS_GENERATED", r.get("skill") + " " + r.get("level") + " (" + r.get("added") + ")");
        return r;
    }

    @GetMapping("/skills")
    public List<Map<String, Object>> skills() { return svc.adminSkills(); }

    @GetMapping("/questions")
    public List<Map<String, Object>> questions(@RequestParam String skill) { return svc.adminQuestions(skill); }

    @PostMapping("/questions")
    public Map<String, Object> add(Authentication a, @RequestBody Map<String, String> b) {
        Map<String, Object> r = svc.addQuestions(b.get("skill"), b.get("level"), b.get("lines"), a.getName());
        audit.log(a.getName(), "QUESTIONS_ADDED", r.get("skill") + " (" + r.get("added") + ")");
        return r;
    }

    @PutMapping("/questions/{id}")
    @SuppressWarnings("unchecked")
    public Map<String, String> update(Authentication a, @PathVariable String id, @RequestBody Map<String, Object> b) {
        String skill = svc.updateQuestion(id, (String) b.get("text"), (String) b.get("correct"), (List<String>) b.get("wrong"), (String) b.get("level"), (String) b.get("explanation"));
        audit.log(a.getName(), "QUESTION_EDITED", skill);
        return Map.of("message", "Saved");
    }

    @DeleteMapping("/questions/{id}")
    public Map<String, String> delete(Authentication a, @PathVariable String id) {
        audit.log(a.getName(), "QUESTION_DELETED", svc.deleteQuestion(id));
        return Map.of("message", "Deleted");
    }

    @GetMapping("/attempts")
    public List<Map<String, Object>> attempts() { return svc.recentAttempts(); }
}

package com.hireai.backend.service;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.hireai.backend.model.*;
import com.hireai.backend.model.AssessmentAttempt.Q;
import com.hireai.backend.repository.*;

/**
 * Questions live in the database so Admin can add, edit and delete them. For each skill Admin picks the source:
 * AUTO = the AI writes a fresh set for every attempt (and the questions are saved for review), MANUAL = Admin's own question bank.
 */
@Service
public class AssessmentService {
    private static final Logger log = LoggerFactory.getLogger(AssessmentService.class);
    public static final int GRACE_SECONDS = 30;
    public static final List<String> LEVELS = List.of("Beginner", "Intermediate", "Advanced");
    private static final int MIN_POOL = 20;

    private final AssessmentAttemptRepository attempts; private final SkillScoreRepository scores; private final NotificationService notes;
    private final AiQuestionService ai; private final SettingsService settings; private final CustomQuestionRepository questions;
    private final SkillSettingRepository skillSettings;

    public AssessmentService(AssessmentAttemptRepository attempts, SkillScoreRepository scores, NotificationService notes, AiQuestionService ai,
                             SettingsService settings, CustomQuestionRepository questions, SkillSettingRepository skillSettings) throws IOException {
        this.attempts = attempts; this.scores = scores; this.notes = notes; this.ai = ai; this.settings = settings;
        this.questions = questions; this.skillSettings = skillSettings;
        seedBuiltIn();
    }

    private int dur() { return settings.get().assessmentMinutes * 60; }
    private static String lvl(CustomQuestion c) { return c.level == null ? "Intermediate" : c.level; }
    public static String normLevel(String l) { for (String x : LEVELS) if (x.equalsIgnoreCase(l)) return x; return "Intermediate"; }

    private void seedBuiltIn() throws IOException {
        if (settings.get().questionsSeeded) return;
        var stream = getClass().getResourceAsStream("/questions.txt");
        if (stream == null) {
            log.warn("questions.txt was not found, so the built-in questions were not added. Add questions in Admin, Assessments.");
            return;
        }
        Map<String, Set<String>> seen = new HashMap<>();
        for (CustomQuestion c : questions.findAll()) seen.computeIfAbsent(c.skill.toLowerCase(), k -> new HashSet<>()).add(c.text.trim().toLowerCase());
        try (var r = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = r.readLine()) != null) {
                if (line.isBlank() || line.startsWith("#")) continue;
                String[] p = line.split("\\|");
                if (p.length != 6) continue;
                if (!seen.computeIfAbsent(p[0].trim().toLowerCase(), k -> new HashSet<>()).add(p[1].trim().toLowerCase())) continue;
                CustomQuestion c = new CustomQuestion();
                c.skill = p[0].trim(); c.text = p[1].trim(); c.correct = p[2].trim();
                c.wrong = List.of(p[3].trim(), p[4].trim(), p[5].trim()); c.createdBy = "built-in"; c.level = "Intermediate";
                questions.save(c);
            }
        }
        settings.markSeeded();
    }

    // ---------- configuration ----------

    private SkillSetting cfg(String skill) { return skillSettings.findById(skill.toLowerCase()).orElse(null); }

    private String modeOf(String skill) {
        SkillSetting s = cfg(skill);
        String m = s != null && s.mode != null ? s.mode : settings.get().assessmentMode;
        return "AUTO".equals(m) ? "AUTO" : "MANUAL";
    }

    private List<String> levelsOf(String skill) {
        SkillSetting s = cfg(skill);
        return s != null && s.levels != null && !s.levels.isEmpty() ? s.levels : LEVELS;
    }

    private boolean autoOn(String skill) { return "AUTO".equals(modeOf(skill)) && ai.enabled(); }

    private List<CustomQuestion> bank(String skill, String level) {
        return questions.findBySkillIgnoreCase(skill).stream().filter(c -> level.equals(lvl(c))).toList();
    }

    private Map<String, Integer> counts() {
        Map<String, Integer> m = new TreeMap<>();
        for (CustomQuestion c : questions.findAll()) m.merge(c.skill, 1, Integer::sum);
        return m;
    }

    private Set<String> allSkillNames() {
        Set<String> names = new TreeSet<>(counts().keySet());
        skillSettings.findAll().forEach(s -> names.add(s.skill));
        return names;
    }

    private String canonicalSkill(String in) {
        String s = in == null ? "" : in.trim().replaceAll("\\s+", " ");
        for (String k : allSkillNames()) if (k.equalsIgnoreCase(s)) return k;
        for (String k : AiQuestionService.EXTRA_SKILLS) if (k.equalsIgnoreCase(s)) return k;
        return s;
    }

    // ---------- candidate side ----------

    public List<Map<String, Object>> skills() {
        int count = settings.get().questionCount;
        Set<String> names = allSkillNames();
        if (ai.enabled()) names.addAll(AiQuestionService.EXTRA_SKILLS);
        List<Map<String, Object>> out = new ArrayList<>();
        for (String k : names) {
            boolean auto = autoOn(k); boolean any = false;
            List<Map<String, Object>> lv = new ArrayList<>();
            for (String level : LEVELS) {
                if (!levelsOf(k).contains(level)) continue;
                int n = bank(k, level).size();
                boolean ok = auto || n >= MIN_POOL; any |= ok;
                lv.add(Map.of("level", level, "available", ok, "questions", auto ? count : Math.min(n, count), "durationMinutes", dur() / 60));
            }
            if (any) out.add(Map.of("skill", k, "source", auto ? "AI" : "Question bank", "levels", lv));
        }
        return out;
    }

    public Map<String, Object> start(String email, String skillIn, String levelIn) {
        String skill = canonicalSkill(skillIn); String level = normLevel(levelIn);
        if (!levelsOf(skill).contains(level)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The " + level + " level is not offered for " + skill);
        var open = attempts.findFirstByCandidateEmailAndSkillAndStatusOrderByStartedAtDesc(email, skill, "IN_PROGRESS");
        if (open.isPresent() && open.get().expiresAt.isAfter(Instant.now())) return view(open.get());
        open.ifPresent(a -> { a.status = "TIMED_OUT"; a.submittedAt = Instant.now(); a.total = a.questions.size(); attempts.save(a); });

        int count = settings.get().questionCount;
        List<CustomQuestion> pick; String source;
        if (autoOn(skill)) {
            try { pick = generate(skill, level, count, Math.min(count, MIN_POOL)); source = "AI"; }
            catch (RuntimeException e) {
                log.warn("AI generation failed for {} ({}): {}", skill, level, e.getMessage());
                pick = new ArrayList<>(bank(skill, level)); source = "Question bank";
                if (pick.size() < MIN_POOL) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "We could not prepare this assessment right now. Please try again in a minute.");
            }
        } else {
            pick = new ArrayList<>(bank(skill, level)); source = "Question bank";
            if (pick.size() < MIN_POOL) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This assessment is not available yet.");
        }
        Collections.shuffle(pick);
        pick = new ArrayList<>(pick.subList(0, Math.min(pick.size(), count)));

        AssessmentAttempt a = new AssessmentAttempt();
        a.candidateEmail = email; a.skill = skill; a.difficulty = level; a.source = source; a.startedAt = Instant.now();
        a.expiresAt = a.startedAt.plusSeconds(dur());
        a.questions = new ArrayList<>();
        for (CustomQuestion c : pick) {
            Q q = new Q(); q.id = UUID.randomUUID().toString().substring(0, 8); q.text = c.text; q.correct = c.correct; q.explanation = c.explanation;
            q.options = new ArrayList<>(); q.options.add(c.correct); q.options.addAll(c.wrong); Collections.shuffle(q.options);
            a.questions.add(q);
        }
        a.total = a.questions.size();
        return view(attempts.save(a));
    }

    /** Asks the AI for fresh questions, keeps them in the bank for Admin review, and returns them. */
    private List<CustomQuestion> generate(String skill, String level, int n, int minOk) {
        List<CustomQuestion> existing = questions.findBySkillIgnoreCase(skill);
        List<String> avoid = existing.stream().filter(c -> level.equals(lvl(c)))
            .sorted(Comparator.comparing((CustomQuestion c) -> c.createdAt).reversed()).limit(40).map(c -> c.text).toList();
        Set<String> seen = new HashSet<>();
        existing.forEach(c -> seen.add(c.text.trim().toLowerCase()));
        List<CustomQuestion> out = new ArrayList<>();
        for (int round = 0; round < 2 && out.size() < n; round++) {
            for (String[] x : ai.generate(skill, level, n - out.size() + 2, avoid)) {
                if (out.size() >= n) break;
                if (!seen.add(x[1].trim().toLowerCase())) continue;
                CustomQuestion c = new CustomQuestion();
                c.skill = skill; c.level = level; c.text = x[1]; c.correct = x[2]; c.wrong = List.of(x[3], x[4], x[5]);
                c.explanation = x[6]; c.createdBy = "AI";
                out.add(c);
            }
        }
        if (out.size() < minOk) throw new IllegalStateException("The AI returned only " + out.size() + " usable questions");
        questions.saveAll(out);
        return out;
    }

    private Map<String, Object> view(AssessmentAttempt a) {
        List<Map<String, Object>> qs = new ArrayList<>();
        for (Q q : a.questions) qs.add(Map.of("id", q.id, "text", q.text, "options", q.options)); // no answers
        return Map.of("attemptId", a.id, "skill", a.skill, "level", a.difficulty, "expiresAt", a.expiresAt.toString(), "questions", qs);
    }

    public Map<String, Object> submit(String email, String id, Map<String, String> answers) {
        AssessmentAttempt a = attempts.findById(id).filter(x -> x.candidateEmail.equals(email))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Attempt not found"));
        if (!"IN_PROGRESS".equals(a.status)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Already submitted");
        Instant now = Instant.now();
        boolean late = now.isAfter(a.expiresAt.plusSeconds(GRACE_SECONDS));
        int ok = 0;
        if (!late && answers != null) for (Q q : a.questions) if (q.correct.equals(answers.get(q.id))) ok++;
        a.answers = late ? new HashMap<>() : (answers == null ? new HashMap<>() : answers);
        a.correct = ok; a.total = a.questions.size(); a.percent = Math.round(ok * 100f / a.total);
        a.submittedAt = now; a.status = late ? "TIMED_OUT" : "SUBMITTED";
        attempts.save(a);
        String level = normLevel(a.difficulty);
        SkillScore s = scores.findByCandidateEmailAndSkill(email, a.skill).stream()
            .filter(x -> level.equals(x.level == null ? "Intermediate" : x.level)).findFirst().orElseGet(SkillScore::new);
        s.candidateEmail = email; s.skill = a.skill; s.level = level; s.percent = a.percent; s.assessedAt = now;
        scores.save(s);
        notes.notify(email, "Assessment completed: " + a.skill + " (" + level + ") " + a.percent + "%");
        return result(a);
    }

    private Map<String, Object> result(AssessmentAttempt a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.id); m.put("skill", a.skill); m.put("level", normLevel(a.difficulty)); m.put("total", a.total); m.put("correct", a.correct);
        m.put("incorrect", a.total - a.correct); m.put("percent", a.percent); m.put("difficulty", a.difficulty);
        m.put("status", a.status); m.put("date", a.submittedAt); m.put("source", a.source);
        m.put("effective", (int) Math.round(a.percent * SkillScore.weight(normLevel(a.difficulty))));
        m.put("timeTakenSeconds", a.startedAt != null && a.submittedAt != null ? Duration.between(a.startedAt, a.submittedAt).getSeconds() : null);
        m.put("verification", "Verified by a HireGo assessment. This is not a professional certification.");
        return m;
    }

    public List<Map<String, Object>> history(String email) {
        return attempts.findByCandidateEmailOrderByStartedAtDesc(email).stream()
            .filter(a -> !"IN_PROGRESS".equals(a.status)).map(this::result).toList();
    }

    /** Full report with the correct answers and explanations. Only available after the attempt is finished. */
    public Map<String, Object> report(String email, String id) {
        AssessmentAttempt a = attempts.findById(id).filter(x -> x.candidateEmail.equals(email) && !"IN_PROGRESS".equals(x.status))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report not found"));
        Map<String, Object> m = result(a);
        List<Map<String, Object>> review = new ArrayList<>();
        for (Q q : a.questions) {
            String given = a.answers == null ? null : a.answers.get(q.id);
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("text", q.text); r.put("yourAnswer", given); r.put("correctAnswer", q.correct);
            r.put("isCorrect", q.correct.equals(given)); r.put("explanation", q.explanation);
            review.add(r);
        }
        m.put("review", review);
        return m;
    }

    // ---------- admin side ----------

    public Map<String, Object> config() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("aiEnabled", ai.enabled()); m.put("model", ai.model()); m.put("defaultMode", settings.get().assessmentMode);
        m.put("levels", LEVELS); m.put("minQuestionsPerLevel", MIN_POOL); m.put("questionCount", settings.get().questionCount);
        return m;
    }

    public void setDefaultMode(String mode) { settings.setAssessmentMode(mode); }

    public List<Map<String, Object>> adminSkills() {
        Map<String, int[]> m = new TreeMap<>(); // [total, built-in]
        Map<String, Map<String, Integer>> by = new HashMap<>();
        for (CustomQuestion c : questions.findAll()) {
            int[] x = m.computeIfAbsent(c.skill, k -> new int[2]);
            x[0]++; if ("built-in".equals(c.createdBy)) x[1]++;
            by.computeIfAbsent(c.skill, k -> new HashMap<>()).merge(lvl(c), 1, Integer::sum);
        }
        skillSettings.findAll().forEach(s -> m.putIfAbsent(s.skill, new int[2]));
        for (String k : AiQuestionService.EXTRA_SKILLS) m.putIfAbsent(k, new int[2]);
        List<Map<String, Object>> out = new ArrayList<>();
        m.forEach((k, x) -> {
            boolean auto = autoOn(k); SkillSetting s = cfg(k);
            Map<String, Integer> lc = new LinkedHashMap<>();
            for (String level : LEVELS) lc.put(level, by.getOrDefault(k, Map.of()).getOrDefault(level, 0));
            boolean available = false;
            for (String level : levelsOf(k)) if (auto || lc.get(level) >= MIN_POOL) available = true;
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("skill", k); r.put("mode", modeOf(k)); r.put("modeIsDefault", s == null || s.mode == null); r.put("levels", levelsOf(k));
            r.put("byLevel", lc); r.put("builtIn", x[1]); r.put("added", x[0] - x[1]); r.put("total", x[0]);
            r.put("available", available); r.put("aiActive", auto);
            out.add(r);
        });
        return out;
    }

    public void saveSkillSetting(String skillIn, String mode, List<String> levels) {
        String skill = canonicalSkill(skillIn);
        if (skill.length() < 2 || skill.length() > 40) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Skill name must be 2 to 40 characters");
        if (mode != null && !mode.isBlank() && !List.of("AUTO", "MANUAL").contains(mode))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose Auto (AI) or Manual (own questions)");
        List<String> lv = levels == null ? List.of() : levels.stream().map(AssessmentService::normLevel).distinct().toList();
        if (lv.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Offer at least one level");
        SkillSetting s = cfg(skill); if (s == null) s = new SkillSetting();
        s.id = skill.toLowerCase(); s.skill = skill; s.mode = mode == null || mode.isBlank() ? null : mode; s.levels = lv;
        skillSettings.save(s);
    }

    public Map<String, Object> adminGenerate(String skillIn, String levelIn, int count) {
        if (!ai.enabled()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "AI is not set up. Add ANTHROPIC_API_KEY on the server first.");
        String skill = canonicalSkill(skillIn); String level = normLevel(levelIn);
        if (skill.length() < 2) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a skill");
        int n = Math.max(5, Math.min(50, count));
        try {
            List<CustomQuestion> g = generate(skill, level, n, 5);
            return Map.of("skill", skill, "level", level, "added", g.size());
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The AI could not generate questions right now: " + e.getMessage());
        }
    }

    public List<Map<String, Object>> adminQuestions(String skill) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (CustomQuestion c : questions.findBySkillIgnoreCase(skill)) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", c.id); m.put("level", lvl(c));
            m.put("source", "built-in".equals(c.createdBy) ? "built-in" : "AI".equals(c.createdBy) ? "AI generated" : "added by admin");
            m.put("text", c.text); m.put("correct", c.correct); m.put("wrong", c.wrong); m.put("explanation", c.explanation);
            out.add(m);
        }
        return out;
    }

    /** One question per line: question|correct|wrong 1|wrong 2|wrong 3 and an optional |explanation. Duplicates are skipped. */
    public Map<String, Object> addQuestions(String skillIn, String levelIn, String lines, String by) {
        String skill = canonicalSkill(skillIn); String level = normLevel(levelIn);
        if (skill.length() < 2 || skill.length() > 40)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Skill name must be 2 to 40 characters");
        if (lines == null || lines.isBlank())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Add at least one question");
        Set<String> seen = new HashSet<>();
        for (CustomQuestion c : questions.findBySkillIgnoreCase(skill)) seen.add(c.text.trim().toLowerCase());
        int added = 0, n = 0;
        List<String> skipped = new ArrayList<>();
        for (String raw : lines.split("\\R")) {
            n++;
            if (raw.isBlank()) continue;
            String[] p = raw.split("\\|");
            if ((p.length != 5 && p.length != 6) || Arrays.stream(p, 0, 5).anyMatch(String::isBlank)) { skipped.add("Line " + n + ": use question|correct|wrong1|wrong2|wrong3"); continue; }
            for (int i = 0; i < p.length; i++) p[i] = p[i].trim();
            if (new HashSet<>(List.of(p[1].toLowerCase(), p[2].toLowerCase(), p[3].toLowerCase(), p[4].toLowerCase())).size() < 4) { skipped.add("Line " + n + ": the four answers must be different"); continue; }
            if (!seen.add(p[0].toLowerCase())) { skipped.add("Line " + n + ": duplicate question"); continue; }
            CustomQuestion c = new CustomQuestion();
            c.skill = skill; c.level = level; c.text = p[0]; c.correct = p[1]; c.wrong = List.of(p[2], p[3], p[4]);
            c.explanation = p.length == 6 ? p[5] : null; c.createdBy = by;
            questions.save(c); added++;
        }
        return Map.of("skill", skill, "level", level, "added", added, "skipped", skipped, "totalNow", bank(skill, level).size());
    }

    public String updateQuestion(String id, String text, String correct, List<String> wrong, String level, String explanation) {
        CustomQuestion c = questions.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found"));
        if (text == null || text.isBlank() || correct == null || correct.isBlank() || wrong == null || wrong.size() != 3
            || wrong.stream().anyMatch(w -> w == null || w.isBlank()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fill in the question, the correct answer and three wrong answers");
        Set<String> opts = new HashSet<>();
        opts.add(correct.trim().toLowerCase()); wrong.forEach(w -> opts.add(w.trim().toLowerCase()));
        if (opts.size() < 4) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The four answers must be different");
        for (CustomQuestion o : questions.findBySkillIgnoreCase(c.skill))
            if (!o.id.equals(c.id) && o.text.trim().equalsIgnoreCase(text.trim()))
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Another question with the same text already exists for this skill");
        c.text = text.trim(); c.correct = correct.trim(); c.wrong = wrong.stream().map(String::trim).toList();
        c.level = normLevel(level); c.explanation = explanation == null || explanation.isBlank() ? null : explanation.trim();
        questions.save(c);
        return c.skill;
    }

    public String deleteQuestion(String id) {
        CustomQuestion c = questions.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found"));
        questions.delete(c);
        return c.skill;
    }

    public List<Map<String, Object>> recentAttempts() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (AssessmentAttempt a : attempts.findTop100ByOrderByStartedAtDesc()) {
            if ("IN_PROGRESS".equals(a.status)) continue;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", a.id); m.put("candidateEmail", a.candidateEmail); m.put("skill", a.skill); m.put("level", normLevel(a.difficulty)); m.put("percent", a.percent);
            m.put("correct", a.correct); m.put("total", a.total); m.put("status", a.status); m.put("source", a.source); m.put("date", a.submittedAt);
            out.add(m);
        }
        return out;
    }
}

package com.hireai.backend.model;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

/** Best-known result for one skill at one level. Written by the assessment module, read by job matching. */
@Document(collection = "candidateSkillScores")
@CompoundIndex(name = "candidate_skill_level", def = "{'candidateEmail':1,'skill':1,'level':1}")
public class SkillScore {
    @Id public String id;
    public String candidateEmail, skill, level = "Intermediate";
    public int percent;
    public Instant assessedAt;

    /** How much a level counts toward job requirements: Beginner 70%, Intermediate 85%, Advanced 100%. */
    public static double weight(String level) { return "Beginner".equals(level) ? 0.7 : "Advanced".equals(level) ? 1.0 : 0.85; }

    public int effective() { return (int) Math.round(percent * weight(level)); }

    public Map<String, Object> view() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("skill", skill); m.put("level", level); m.put("percent", percent); m.put("effective", effective()); m.put("assessedAt", assessedAt);
        return m;
    }
}

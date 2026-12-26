package com.hireai.backend.model;

import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/** Admin choices for one skill: where its questions come from and which levels are offered. */
@Document(collection = "skillSettings")
public class SkillSetting {
    @Id public String id;          // skill name in lower case
    public String skill;
    public String mode;            // "AUTO" (AI writes fresh questions) | "MANUAL" (admin's own bank) | null = platform default
    public List<String> levels;    // null or empty = all levels
}

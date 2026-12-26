package com.hireai.backend.service;

import java.time.Duration;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/** Writes assessment questions with an LLM when an API key is configured. Replace this class to change provider. */
@Service
public class AiQuestionService {
    public static final List<String> EXTRA_SKILLS = List.of("Spring Boot", "React", "React Native", "MongoDB",
        "HTML/CSS", "C++", "Data Structures and Algorithms");

    @Value("${app.ai.api-key:}") private String key;
    @Value("${app.ai.model:claude-sonnet-5-5}") private String model;

    public boolean enabled() { return key != null && !key.isBlank(); }
    public String model() { return model; }

    private static String guide(String level) {
        return switch (level) {
            case "Beginner" -> "BEGINNER level: fundamental concepts, definitions, basic syntax and simple code reading, for someone with up to 1 year of experience.";
            case "Advanced" -> "ADVANCED level: deep internals, design trade-offs, performance, concurrency or security edge cases and tricky debugging scenarios, for senior engineers with 4 or more years of experience.";
            default -> "INTERMEDIATE level: practical problems, typical pitfalls, short code reading and real project scenarios, for someone with 1 to 3 years of experience.";
        };
    }

    /** Each result: {skill, question, correct, wrong1, wrong2, wrong3, explanation}. */
    public List<String[]> generate(String skill, String level, int n, List<String> avoid) {
        StringBuilder p = new StringBuilder();
        p.append("You write fair, unambiguous multiple-choice assessment questions. Write exactly ").append(n)
            .append(" different questions that test practical knowledge of ").append(skill).append(" at ").append(guide(level))
            .append(" Mix them: about half knowledge questions, a quarter short code-reading questions (keep any code on one line), and a quarter scenario questions.")
            .append(" Output ONLY ").append(n).append(" lines in exactly this format, with no numbering and no extra text:")
            .append(" question|correct answer|wrong answer 1|wrong answer 2|wrong answer 3|one sentence explaining why the correct answer is right.")
            .append(" Never use the | character inside any text. Exactly one answer must be correct and the wrong answers must be plausible.");
        if (avoid != null && !avoid.isEmpty()) {
            p.append(" Do not repeat or closely rephrase any of these existing questions:");
            for (String a : avoid) p.append("\n- ").append(a);
        }
        var factory = new JdkClientHttpRequestFactory();
        factory.setReadTimeout(Duration.ofSeconds(150));
        Map<?, ?> res = RestClient.builder().requestFactory(factory).build().post().uri("https://api.anthropic.com/v1/messages")
            .header("x-api-key", key).header("anthropic-version", "2023-06-01")
            .contentType(MediaType.APPLICATION_JSON)
            .body(Map.of("model", model, "max_tokens", Math.min(16000, 400 * n + 600),
                "messages", List.of(Map.of("role", "user", "content", p.toString()))))
            .retrieve().body(Map.class);
        String text = ((Map<?, ?>) ((List<?>) res.get("content")).get(0)).get("text").toString();
        List<String[]> out = new ArrayList<>(); Set<String> seen = new HashSet<>();
        for (String raw : text.split("\\R")) {
            String line = raw.replaceFirst("^\\s*(?:[-*]|\\d+[.)])\\s*", "");
            String[] x = line.split("\\|");
            if (x.length < 5 || x.length > 6) continue;
            for (int i = 0; i < x.length; i++) x[i] = x[i].trim();
            if (Arrays.stream(x, 0, 5).anyMatch(String::isBlank)) continue;
            if (new HashSet<>(List.of(x[1].toLowerCase(), x[2].toLowerCase(), x[3].toLowerCase(), x[4].toLowerCase())).size() < 4) continue;
            if (!seen.add(x[0].toLowerCase())) continue;
            out.add(new String[]{skill, x[0], x[1], x[2], x[3], x[4], x.length == 6 ? x[5] : ""});
        }
        return out;
    }
}

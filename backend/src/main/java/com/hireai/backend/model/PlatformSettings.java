package com.hireai.backend.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "platformSettings")
public class PlatformSettings {
    @Id public String id = "default";
    public String siteName = "HireGo", supportEmail = "", announcement = "";
    public int jobMaxDays = 10;        // 1-10, never above the platform limit of 10
    public int assessmentMinutes = 30; // 5-120
    public String assessmentMode = "MANUAL"; // default question source: AUTO (AI) or MANUAL (own questions)
    public int questionCount = 20;     // 20-50
    public boolean registrationOpen = true;
    public boolean questionsSeeded = false; // set once the built-in questions are copied into the database
}

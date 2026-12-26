package com.hireai.backend.dto;

import java.time.LocalDateTime;

public record AuthResponse(
    String token,
    String tokenType,
    String id,
    String name,
    String email,
    String role,
    LocalDateTime createdAt
) {}
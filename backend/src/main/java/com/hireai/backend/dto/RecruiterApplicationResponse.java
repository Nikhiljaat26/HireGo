
package com.hireai.backend.dto;

import java.time.LocalDateTime;

public record RecruiterApplicationResponse(
    String id,
    String name,
    String email,
    String company,
    String phone,
    String approvalStatus,
    LocalDateTime createdAt
) {}

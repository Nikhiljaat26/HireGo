
package com.hireai.backend.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.hireai.backend.dto.RecruiterApplicationResponse;
import com.hireai.backend.model.User;
import com.hireai.backend.repository.UserRepository;

@RestController
@RequestMapping("/api/admin/recruiters")
public class AdminRecruiterController {

    private final UserRepository userRepository;
    private final com.hireai.backend.service.AuditService audit;
    private final com.hireai.backend.service.NotificationService notes;

    public AdminRecruiterController(UserRepository userRepository, com.hireai.backend.service.AuditService audit, com.hireai.backend.service.NotificationService notes) {
        this.userRepository = userRepository;
        this.audit = audit;
        this.notes = notes;
    }

    @GetMapping("/pending")
    public List<RecruiterApplicationResponse> pendingApplications() {

        return userRepository
            .findByRoleAndApprovalStatusOrderByCreatedAtAsc(
                "RECRUITER",
                "PENDING"
            )
            .stream()
            .map(this::toResponse)
            .toList();
    }

    @PostMapping("/{id}/approve")
    public ResponseEntity<?> approve(@PathVariable String id, org.springframework.security.core.Authentication auth) {

        User user = findPending(id);

        if (Boolean.FALSE.equals(user.getEmailVerified()))
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,
                "This recruiter has not verified their email yet");
        user.setApprovalStatus("APPROVED");
        userRepository.save(user);
        audit.log(auth.getName(), "RECRUITER_APPROVED", user.getEmail());
        notes.notify(user.getEmail(), "Your company has been approved. You can now post jobs.");

        return ResponseEntity.ok(
            java.util.Map.of("message", "Recruiter approved successfully")
        );
    }

    @PostMapping("/{id}/reject")
    public ResponseEntity<?> reject(@PathVariable String id, org.springframework.security.core.Authentication auth) {

        User user = findPending(id);

        user.setApprovalStatus("REJECTED");
        userRepository.save(user);
        audit.log(auth.getName(), "RECRUITER_REJECTED", user.getEmail());

        return ResponseEntity.ok(
            java.util.Map.of("message", "Recruiter application rejected")
        );
    }

    private User findPending(String id) {

        return userRepository.findByIdAndRoleAndApprovalStatus(
            id,
            "RECRUITER",
            "PENDING"
        ).orElseThrow(() ->
            new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.NOT_FOUND,
                "Pending recruiter application not found"
            )
        );
    }

    private RecruiterApplicationResponse toResponse(User user) {

        return new RecruiterApplicationResponse(
            user.getId(),
            user.getName(),
            user.getEmail(),
            user.getCompany(),
            user.getPhone(),
            user.getApprovalStatus(),
            user.getCreatedAt()
        );
    }
}

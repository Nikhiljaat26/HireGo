package com.hireai.backend.service;

import org.springframework.stereotype.Service;
import com.hireai.backend.model.AuditLog;
import com.hireai.backend.repository.AuditLogRepository;

@Service
public class AuditService {
    private final AuditLogRepository repo;
    public AuditService(AuditLogRepository repo) { this.repo = repo; }

    public void log(String actor, String action, String target) {
        AuditLog l = new AuditLog(); l.actor = actor; l.action = action; l.target = target;
        repo.save(l);
    }
}

package com.hireai.backend.repository;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;
import com.hireai.backend.model.AuditLog;

public interface AuditLogRepository extends MongoRepository<AuditLog, String> {
    List<AuditLog> findTop200ByOrderByAtDesc();
}

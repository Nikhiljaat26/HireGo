package com.hireai.backend.repository;

import java.time.Instant;
import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;
import com.hireai.backend.model.Job;

public interface JobRepository extends MongoRepository<Job, String> {
    List<Job> findByStatusAndExpiresAtAfterOrderByPublishedAtDesc(String status, Instant now);
    List<Job> findByRecruiterEmailOrderByPublishedAtDesc(String email);
    List<Job> findByStatusAndExpiresAtBefore(String status, Instant now);
}

package com.hireai.backend.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;
import com.hireai.backend.model.AssessmentAttempt;

public interface AssessmentAttemptRepository extends MongoRepository<AssessmentAttempt, String> {
    List<AssessmentAttempt> findByCandidateEmailOrderByStartedAtDesc(String email);
    Optional<AssessmentAttempt> findFirstByCandidateEmailAndSkillAndStatusOrderByStartedAtDesc(String email, String skill, String status);
    long countByStatus(String status);
    List<AssessmentAttempt> findTop100ByOrderByStartedAtDesc();
    void deleteByCandidateEmail(String email);
}

package com.hireai.backend.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;
import com.hireai.backend.model.JobApplication;

public interface JobApplicationRepository extends MongoRepository<JobApplication, String> {
    List<JobApplication> findByJobId(String jobId);
    List<JobApplication> findByCandidateEmailOrderByAppliedAtDesc(String email);
    Optional<JobApplication> findByJobIdAndCandidateEmail(String jobId, String email);
    void deleteByJobId(String jobId);
    void deleteByCandidateEmail(String email);
}

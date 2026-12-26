package com.hireai.backend.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import com.hireai.backend.model.CandidateProfile;

public interface CandidateProfileRepository extends MongoRepository<CandidateProfile, String> {}

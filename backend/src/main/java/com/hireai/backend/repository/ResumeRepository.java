package com.hireai.backend.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import com.hireai.backend.model.Resume;

public interface ResumeRepository extends MongoRepository<Resume, String> {}

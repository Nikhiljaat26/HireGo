package com.hireai.backend.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import com.hireai.backend.model.EmailOtp;

public interface EmailOtpRepository extends MongoRepository<EmailOtp, String> {}

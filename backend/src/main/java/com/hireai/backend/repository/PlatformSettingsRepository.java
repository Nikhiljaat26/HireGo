package com.hireai.backend.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import com.hireai.backend.model.PlatformSettings;

public interface PlatformSettingsRepository extends MongoRepository<PlatformSettings, String> {}

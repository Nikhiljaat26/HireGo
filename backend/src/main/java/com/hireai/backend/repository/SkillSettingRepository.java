package com.hireai.backend.repository;

import org.springframework.data.mongodb.repository.MongoRepository;
import com.hireai.backend.model.SkillSetting;

public interface SkillSettingRepository extends MongoRepository<SkillSetting, String> {}

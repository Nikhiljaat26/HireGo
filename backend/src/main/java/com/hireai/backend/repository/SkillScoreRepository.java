package com.hireai.backend.repository;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;
import com.hireai.backend.model.SkillScore;

public interface SkillScoreRepository extends MongoRepository<SkillScore, String> {
    List<SkillScore> findByCandidateEmail(String email);
    java.util.List<SkillScore> findByCandidateEmailAndSkill(String email, String skill);
    void deleteByCandidateEmail(String email);
}

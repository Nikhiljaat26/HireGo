package com.hireai.backend.repository;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;
import com.hireai.backend.model.CustomQuestion;

public interface CustomQuestionRepository extends MongoRepository<CustomQuestion, String> {
    List<CustomQuestion> findBySkillIgnoreCase(String skill);
}

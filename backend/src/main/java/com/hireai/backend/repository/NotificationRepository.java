package com.hireai.backend.repository;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;
import com.hireai.backend.model.Notification;

public interface NotificationRepository extends MongoRepository<Notification, String> {
    List<Notification> findTop50ByEmailOrderByCreatedAtDesc(String email);
    long countByEmailAndReadFalse(String email);
    void deleteByEmail(String email);
}

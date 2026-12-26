
package com.hireai.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.mongodb.repository.MongoRepository;

import com.hireai.backend.model.User;

public interface UserRepository extends MongoRepository<User, String> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    List<User> findByRoleAndApprovalStatusOrderByCreatedAtAsc(
        String role,
        String approvalStatus
    );

    Optional<User> findByIdAndRoleAndApprovalStatus(
        String id,
        String role,
        String approvalStatus
    );
    long countByRole(String role);
    long countByRoleAndApprovalStatus(String role, String approvalStatus);
    java.util.List<User> findByRole(String role);
}

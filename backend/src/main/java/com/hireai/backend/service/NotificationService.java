package com.hireai.backend.service;

import org.springframework.stereotype.Service;
import com.hireai.backend.model.Notification;
import com.hireai.backend.model.User;
import com.hireai.backend.repository.NotificationRepository;
import com.hireai.backend.repository.UserRepository;

/** In-app notifications. Email delivery for these is not connected. */
@Service
public class NotificationService {
    private final NotificationRepository repo; private final UserRepository users;
    public NotificationService(NotificationRepository repo, UserRepository users) { this.repo = repo; this.users = users; }

    public void notify(String email, String message) {
        if (email == null) return;
        Notification n = new Notification(); n.email = email; n.message = message;
        repo.save(n);
    }

    public void notifyRole(String role, String message) {
        for (User u : users.findByRole(role)) notify(u.getEmail(), message);
    }
}

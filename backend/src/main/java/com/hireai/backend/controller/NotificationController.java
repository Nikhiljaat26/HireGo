package com.hireai.backend.controller;

import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import com.hireai.backend.model.Notification;
import com.hireai.backend.repository.NotificationRepository;

@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {
    private final NotificationRepository repo;
    public NotificationController(NotificationRepository r) { repo = r; }

    @GetMapping
    public Map<String, Object> list(Authentication a) {
        return Map.of("items", repo.findTop50ByEmailOrderByCreatedAtDesc(a.getName()), "unread", repo.countByEmailAndReadFalse(a.getName()));
    }

    @DeleteMapping
    public Map<String, String> clear(Authentication a) { repo.deleteByEmail(a.getName()); return Map.of("message", "Cleared"); }

    @DeleteMapping("/{id}")
    public Map<String, String> remove(Authentication a, @PathVariable String id) {
        repo.findById(id).filter(n -> n.email.equals(a.getName())).ifPresent(repo::delete);
        return Map.of("message", "Removed");
    }

    @PostMapping("/read-all")
    public Map<String, String> readAll(Authentication a) {
        List<Notification> l = repo.findTop50ByEmailOrderByCreatedAtDesc(a.getName());
        l.forEach(n -> n.read = true); repo.saveAll(l);
        return Map.of("message", "ok");
    }
}

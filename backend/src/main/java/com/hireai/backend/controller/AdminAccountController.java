package com.hireai.backend.controller;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.hireai.backend.model.User;
import com.hireai.backend.repository.UserRepository;
import com.hireai.backend.service.AccountService;

@RestController
public class AdminAccountController {
    private final UserRepository users; private final AccountService accounts;
    public AdminAccountController(UserRepository u, AccountService a) { users = u; accounts = a; }

    @DeleteMapping("/api/admin/users/{id}")
    public Map<String, String> delete(Authentication a, @PathVariable String id) {
        User u = users.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
        if (u.getEmail().equals(a.getName())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot delete your own account");
        accounts.delete(u, a.getName());
        return Map.of("message", "Account deleted");
    }
}

package com.hireai.backend.controller;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.hireai.backend.model.User;
import com.hireai.backend.repository.UserRepository;

@RestController
public class AccountController {
    private final UserRepository users;
    private final PasswordEncoder encoder;
    public AccountController(UserRepository u, PasswordEncoder e) { users = u; encoder = e; }

    private User me(Authentication a) { return users.findByEmail(a.getName()).orElseThrow(); }

    private Map<String, Object> view(User u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId()); m.put("name", u.getName()); m.put("email", u.getEmail()); m.put("role", u.getRole());
        m.put("company", u.getCompany()); m.put("phone", u.getPhone()); m.put("approvalStatus", u.getApprovalStatus());
        return m;
    }

    @GetMapping("/api/users/me")
    public Map<String, Object> current(Authentication a) { return view(me(a)); }

    @PutMapping("/api/v1/account")
    public Map<String, Object> update(Authentication a, @RequestBody Map<String, String> b) {
        User u = me(a);
        String name = b.get("name");
        if (name != null && !name.isBlank()) u.setName(name.trim());
        if ("RECRUITER".equals(u.getRole())) {
            if (b.get("company") != null && !b.get("company").isBlank()) u.setCompany(b.get("company").trim());
            if (b.get("phone") != null && !b.get("phone").isBlank()) u.setPhone(b.get("phone").trim());
        }
        return view(users.save(u));
    }

    @PostMapping("/api/v1/account/password")
    public Map<String, String> password(Authentication a, @RequestBody Map<String, String> b) {
        User u = me(a);
        String cur = b.get("currentPassword"), next = b.get("newPassword");
        if (cur == null || !encoder.matches(cur, u.getPassword()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect");
        if (next == null || next.length() < 8 || next.length() > 72)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password must be 8 to 72 characters");
        u.setPassword(encoder.encode(next)); users.save(u);
        return Map.of("message", "Password updated");
    }
}

package com.hireai.backend.config;

import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import com.hireai.backend.model.User;
import com.hireai.backend.repository.UserRepository;

@Component
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log =
        LoggerFactory.getLogger(AdminBootstrap.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final org.springframework.core.env.Environment env;

    public AdminBootstrap(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            org.springframework.core.env.Environment env) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.env = env;
    }

    @Override
    public void run(ApplicationArguments args) {

        boolean adminExists = userRepository.findAll()
            .stream()
            .anyMatch(user -> "ADMIN".equals(user.getRole()));

        if (adminExists) {
            log.info("Admin already exists. Bootstrap skipped.");
            return;
        }

        String name = env.getProperty("ADMIN_NAME");
        String email = env.getProperty("ADMIN_EMAIL");
        String password = env.getProperty("ADMIN_PASSWORD");

        if (name == null || name.isBlank()
                || email == null || email.isBlank()
                || password == null || password.length() < 12) {
            log.warn("Admin not created. Configure ADMIN_NAME, ADMIN_EMAIL and a password of at least 12 characters.");
            return;
        }

        email = email.trim().toLowerCase(Locale.ROOT);

        if (userRepository.existsByEmail(email)) {
            throw new IllegalStateException(
                "Admin email already belongs to another account. No role was changed."
            );
        }

        User admin = new User(
            name.trim(),
            email,
            passwordEncoder.encode(password)
        );

        admin.setRole("ADMIN");
        admin.setApprovalStatus("APPROVED");

        userRepository.save(admin);

        log.info("Initial Admin account created successfully.");
    }
}

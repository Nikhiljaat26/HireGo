
package com.hireai.backend.service;

import java.util.Locale;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.hireai.backend.dto.AuthResponse;
import com.hireai.backend.dto.LoginRequest;
import com.hireai.backend.dto.RecruiterApplicationRequest;
import com.hireai.backend.dto.RegisterRequest;
import com.hireai.backend.model.User;
import com.hireai.backend.repository.UserRepository;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final OtpService otp;
    private final SettingsService settings;
    private final NotificationService notes;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            OtpService otp,
            SettingsService settings,
            NotificationService notes) {
        this.userRepository = userRepository;
        this.otp = otp;
        this.settings = settings;
        this.notes = notes;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    // Candidate registration
    public AuthResponse register(RegisterRequest request) {

        String email = normalizeEmail(request.email());

        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Email is already registered"
            );
        }

        if (!settings.get().registrationOpen)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Registration is currently closed");

        User user = new User(
            request.name().trim(),
            email,
            passwordEncoder.encode(request.password())
        );

        user.setRole("CANDIDATE");
        user.setApprovalStatus("APPROVED");
        user.setEmailVerified(Boolean.FALSE);

        try {
            user = userRepository.save(user);
        } catch (DuplicateKeyException exception) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Email is already registered"
            );
        }

        otp.send(email);
        // No token is issued until the email is verified.
        return new AuthResponse(null, "Bearer", user.getId(), user.getName(), user.getEmail(), user.getRole(), user.getCreatedAt());
    }

    // Recruiter application - no JWT issued here
    public void applyRecruiter(RecruiterApplicationRequest request) {

        String email = normalizeEmail(request.email());

        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "This email is already registered"
            );
        }

        User user = new User(
            request.name().trim(),
            email,
            passwordEncoder.encode(request.password())
        );

        user.setRole("RECRUITER");
        user.setCompany(request.company().trim());
        user.setPhone(request.phone().trim());
        user.setApprovalStatus("PENDING");
        user.setEmailVerified(Boolean.FALSE);

        try {
            userRepository.save(user);
        } catch (DuplicateKeyException exception) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "This email is already registered"
            );
        }
        otp.send(email);
        notes.notifyRole("ADMIN", "New recruiter request from " + request.company().trim() + " (" + email + ")");
    }

    // Login
    public AuthResponse login(LoginRequest request) {

        String email = normalizeEmail(request.email());

        User user = userRepository.findByEmail(email)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid email or password"
            ));

        if (!passwordEncoder.matches(
                request.password(), user.getPassword())) {
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid email or password"
            );
        }

        if (Boolean.FALSE.equals(user.getEmailVerified())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Please verify your email first");
        }
        if ("SUSPENDED".equals(user.getApprovalStatus())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This account has been suspended");
        }
        if ("RECRUITER".equals(user.getRole())) {

            if ("PENDING".equals(user.getApprovalStatus())) {
                throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Your recruiter application is pending Admin approval"
                );
            }

            if (!"APPROVED".equals(user.getApprovalStatus())) {
                throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Your recruiter application has not been approved"
                );
            }
        }

        return createResponse(user);
    }

    private AuthResponse createResponse(User user) {

        String token = jwtService.generateToken(
            user.getEmail(),
            user.getRole()
        );

        return new AuthResponse(
            token,
            "Bearer",
            user.getId(),
            user.getName(),
            user.getEmail(),
            user.getRole(),
            user.getCreatedAt()
        );
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}

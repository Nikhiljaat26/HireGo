package com.hireai.backend.service;

import java.security.SecureRandom;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.hireai.backend.model.*;
import com.hireai.backend.repository.*;

/** Codes for email verification, phone verification and password reset: 6 digits, hashed, valid 10 minutes, 5 attempts, 60 s resend gap. */
@Service
public class OtpService {
    private static final Logger log = LoggerFactory.getLogger(OtpService.class);
    private final EmailOtpRepository repo; private final UserRepository users; private final PasswordEncoder encoder;
    private final ObjectProvider<JavaMailSender> mail; private final NotificationService notes;
    @Value("${app.otp.log-codes:false}") private boolean logCodes;
    @Value("${app.mail.from:no-reply@hireai.local}") private String from;

    public OtpService(EmailOtpRepository r, UserRepository u, PasswordEncoder e, ObjectProvider<JavaMailSender> m, NotificationService n) {
        repo = r; users = u; encoder = e; mail = m; notes = n;
        log.info(m.getIfAvailable() == null
            ? "EMAIL: SMTP is NOT configured. Verification and reset codes are printed in this log (local mode only)."
            : "EMAIL: SMTP is configured. Codes are sent by email.");
    }

    /** Silent for unknown or already verified emails so nobody can probe which emails are registered. */
    public void send(String email) {
        User u = users.findByEmail(email).orElse(null);
        if (u == null || !Boolean.FALSE.equals(u.getEmailVerified())) return;
        sendEmail("verify:" + email, email, "email verification");
    }

    public void sendReset(String email) {
        if (users.findByEmail(email).isEmpty()) return;
        sendEmail("reset:" + email, email, "password reset");
    }

    private String newCode(String key) {
        EmailOtp o = repo.findById(key).orElseGet(EmailOtp::new);
        Instant now = Instant.now();
        if (o.lastSentAt != null && o.lastSentAt.plusSeconds(60).isAfter(now))
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Please wait a minute before requesting another code");
        String code = String.format("%06d", new SecureRandom().nextInt(1_000_000));
        o.email = key; o.hash = encoder.encode(code); o.expiresAt = now.plusSeconds(600); o.lastSentAt = now; o.attempts = 0;
        repo.save(o);
        return code;
    }

    private void sendEmail(String key, String email, String purpose) {
        String code = newCode(key);
        JavaMailSender sender = mail.getIfAvailable();
        if (sender == null) {
            if (!logCodes) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Email is not configured on this server");
            log.warn("DEV MODE: {} code for {} is {}", purpose, email, code);
            return;
        }
        try {
            SimpleMailMessage m = new SimpleMailMessage();
            m.setFrom(from); m.setTo(email); m.setSubject("Your HireGo " + purpose + " code");
            m.setText("Your " + purpose + " code is " + code + ". It expires in 10 minutes. If you did not ask for it, ignore this email.");
            sender.send(m);
        } catch (MailException e) {
            log.error("Could not send email", e);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not send the email. Try again later");
        }
    }

    private void check(String key, String code) {
        EmailOtp o = repo.findById(key).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "No active code. Request a new one"));
        if (o.expiresAt.isBefore(Instant.now()) || o.attempts >= 5) {
            repo.delete(o);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This code has expired. Request a new one");
        }
        if (code == null || !encoder.matches(code.trim(), o.hash)) {
            o.attempts++; repo.save(o);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Incorrect code");
        }
        repo.delete(o);
    }

    public void verify(String email, String code) {
        check("verify:" + email, code);
        User u = users.findByEmail(email).orElseThrow();
        u.setEmailVerified(Boolean.TRUE); users.save(u);
        notes.notify(email, "RECRUITER".equals(u.getRole())
            ? "Your email is verified. Your company application is now waiting for Admin approval."
            : "Welcome to HireGo! Complete your profile and verify your skills to get matched with jobs.");
    }

    public void reset(String email, String code, String newPassword) {
        if (newPassword == null || newPassword.length() < 8 || newPassword.length() > 72)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password must be 8 to 72 characters");
        check("reset:" + email, code);
        User u = users.findByEmail(email).orElseThrow();
        u.setPassword(encoder.encode(newPassword)); users.save(u);
    }
}

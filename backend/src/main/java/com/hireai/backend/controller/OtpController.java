package com.hireai.backend.controller;

import java.util.Locale;
import java.util.Map;
import org.springframework.web.bind.annotation.*;
import com.hireai.backend.service.OtpService;

@RestController
@RequestMapping("/api/auth")
public class OtpController {
    private final OtpService otp;
    public OtpController(OtpService otp) { this.otp = otp; }

    @PostMapping("/verify-email")
    public Map<String, String> verify(@RequestBody Map<String, String> b) {
        otp.verify(b.getOrDefault("email", "").trim().toLowerCase(Locale.ROOT), b.get("otp"));
        return Map.of("message", "Email verified. You can sign in now.");
    }

    @PostMapping("/resend-otp")
    public Map<String, String> resend(@RequestBody Map<String, String> b) {
        otp.send(b.getOrDefault("email", "").trim().toLowerCase(Locale.ROOT));
        return Map.of("message", "If this email needs verification, a new code has been sent.");
    }

    @PostMapping("/forgot-password")
    public Map<String, String> forgot(@RequestBody Map<String, String> b) {
        otp.sendReset(b.getOrDefault("email", "").trim().toLowerCase(Locale.ROOT));
        return Map.of("message", "If this email is registered, a reset code has been sent.");
    }

    @PostMapping("/reset-password")
    public Map<String, String> reset(@RequestBody Map<String, String> b) {
        otp.reset(b.getOrDefault("email", "").trim().toLowerCase(Locale.ROOT), b.get("otp"), b.get("newPassword"));
        return Map.of("message", "Password updated. You can sign in now.");
    }
}

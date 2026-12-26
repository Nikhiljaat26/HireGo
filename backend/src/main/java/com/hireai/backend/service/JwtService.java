package com.hireai.backend.service;

import java.util.Date;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;

@Service
public class JwtService {

    @Value("${app.jwt.secret:}")
    private String secret;

    @Value("${app.jwt.expiration-ms:86400000}")
    private long expirationMs;

    private SecretKey signingKey;

    private synchronized SecretKey getSigningKey() {
        if (signingKey != null) return signingKey;
        byte[] bytes;
        if (secret == null || secret.isBlank()) {
            if ("prod".equals(System.getenv("SPRING_PROFILES_ACTIVE")))
                throw new IllegalStateException("JWT_SECRET must be set in production");
            // No JWT_SECRET configured: use a random key so the app still works locally.
            // Tokens become invalid when the server restarts. Set JWT_SECRET in production.
            bytes = new byte[32];
            new java.security.SecureRandom().nextBytes(bytes);
            org.slf4j.LoggerFactory.getLogger(JwtService.class)
                .warn("JWT_SECRET is not set. Using a temporary random key (logins reset on restart).");
        } else {
            try { bytes = Decoders.BASE64.decode(secret); }
            catch (RuntimeException e) { bytes = secret.getBytes(java.nio.charset.StandardCharsets.UTF_8); }
            if (bytes.length < 32)
                throw new IllegalStateException("JWT_SECRET must be at least 32 bytes long");
        }
        signingKey = Keys.hmacShaKeyFor(bytes);
        return signingKey;
    }

    public String generateToken(String email, String role) {
        Date now = new Date();

        if (expirationMs <= 0) {
            throw new IllegalStateException(
                "JWT expiration must be positive"
            );
        }

        return Jwts.builder()
            .subject(email)
            .claim("role", role)
            .issuedAt(now)
            .expiration(new Date(now.getTime() + expirationMs))
            .signWith(getSigningKey())
            .compact();
    }

    public String extractEmail(String token) {
        return getClaims(token).getSubject();
    }

    public boolean isTokenValid(String token, String email) {
        Claims claims = getClaims(token);

        return email.equals(claims.getSubject())
            && claims.getExpiration().after(new Date());
    }

    private Claims getClaims(String token) {
        return Jwts.parser()
            .verifyWith(getSigningKey())
            .build()
            .parseSignedClaims(token)
            .getPayload();
    }
}
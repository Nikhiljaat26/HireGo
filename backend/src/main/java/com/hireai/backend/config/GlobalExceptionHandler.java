package com.hireai.backend.config;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.beans.TypeMismatchException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;

/**
 * Every error reaches the browser as {"message": "..."} with a clear sentence
 * the person can act on.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);
    private static final Map<String, String> LABELS = Map.of("email", "email address", "password", "password", "name",
            "name",
            "company", "company name", "phone", "phone number", "newPassword", "new password");

    private static ResponseEntity<Map<String, Object>> body(HttpStatusCode s, String m) {
        return ResponseEntity.status(s).body(Map.of("message", m, "status", s.value()));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> status(ResponseStatusException e) {
        return body(e.getStatusCode(), e.getReason() == null ? "The request could not be completed." : e.getReason());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> invalid(MethodArgumentNotValidException e) {
        FieldError fe = e.getBindingResult().getFieldError();
        String msg = "Please check the details you entered.";
        if (fe != null) {
            String label = LABELS.getOrDefault(fe.getField(), fe.getField());
            String code = fe.getCode() == null ? "" : fe.getCode();
            Object[] args = fe.getArguments() == null ? new Object[0] : fe.getArguments();
            msg = switch (code) {
                case "NotBlank", "NotNull", "NotEmpty" -> "Please enter your " + label + ".";
                case "Email" -> "Please enter a valid email address.";
                case "Size" -> args.length >= 3
                        ? "The " + label + " must be between " + args[2] + " and " + args[1] + " characters."
                        : "The " + label + " has an invalid length.";
                default -> "The " + label + " is not valid.";
            };
        }
        return body(HttpStatus.BAD_REQUEST, msg);
    }

    @ExceptionHandler({ HttpMessageNotReadableException.class, TypeMismatchException.class })
    public ResponseEntity<Map<String, Object>> unreadable(Exception e) {
        return body(HttpStatus.BAD_REQUEST, "The details sent were not understood. Please check them and try again.");
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, Object>> tooLarge(MaxUploadSizeExceededException e) {
        return body(HttpStatus.CONTENT_TOO_LARGE, "That file is too large. The limit is 5 MB.");
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Map<String, Object>> denied(AccessDeniedException e) {
        return body(HttpStatus.FORBIDDEN, "You do not have permission to do this.");
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<Map<String, Object>> unauthenticated(AuthenticationException e) {
        return body(HttpStatus.UNAUTHORIZED, "Your email or password is incorrect.");
    }

    @ExceptionHandler(DuplicateKeyException.class)
    public ResponseEntity<Map<String, Object>> duplicate(DuplicateKeyException e) {
        return body(HttpStatus.CONFLICT, "This already exists.");
    }

    @ExceptionHandler(ErrorResponseException.class)
    public ResponseEntity<Map<String, Object>> other(ErrorResponseException e) {
        return body(e.getStatusCode(), "The request could not be completed.");
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, Object>> unexpected(RuntimeException e) {
        log.error("Unexpected error", e);
        return body(HttpStatus.INTERNAL_SERVER_ERROR,
                "Something went wrong on the server. Please try again in a moment.");
    }
}

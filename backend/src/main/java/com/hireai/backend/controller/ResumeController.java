package com.hireai.backend.controller;

import java.io.IOException;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import com.hireai.backend.model.*;
import com.hireai.backend.repository.*;

@RestController
public class ResumeController {
    private static final Path DIR = Path.of(System.getProperty("user.dir"), "uploads", "resumes");
    private static final Set<String> EXT = Set.of("pdf", "doc", "docx");
    private final ResumeRepository resumes; private final JobApplicationRepository apps; private final JobRepository jobs;

    public ResumeController(ResumeRepository r, JobApplicationRepository a, JobRepository j) { resumes = r; apps = a; jobs = j; }

    @PostMapping("/api/v1/candidate/resume")
    public Resume upload(Authentication a, @RequestParam("file") MultipartFile f) throws IOException {
        if (f.isEmpty() || f.getSize() > 5L * 1024 * 1024)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a file up to 5 MB");
        String orig = Optional.ofNullable(f.getOriginalFilename()).orElse("resume").replaceAll("[^A-Za-z0-9._ -]", "_");
        String ext = orig.contains(".") ? orig.substring(orig.lastIndexOf('.') + 1).toLowerCase() : "";
        byte[] data = f.getBytes();
        boolean magic = data.length > 4 && (
            (ext.equals("pdf") && data[0] == '%' && data[1] == 'P' && data[2] == 'D' && data[3] == 'F')
            || (ext.equals("docx") && data[0] == 'P' && data[1] == 'K')
            || (ext.equals("doc") && (data[0] & 0xFF) == 0xD0 && (data[1] & 0xFF) == 0xCF));
        if (!EXT.contains(ext) || !magic)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only real PDF, DOC or DOCX files are accepted");
        Files.createDirectories(DIR);
        Resume old = resumes.findById(a.getName()).orElse(null);
        Resume r = new Resume();
        r.email = a.getName(); r.fileName = orig; r.storedName = UUID.randomUUID() + "." + ext;
        r.contentType = "application/octet-stream"; r.size = data.length; r.uploadedAt = Instant.now();
        Files.write(DIR.resolve(r.storedName), data);
        if (old != null) Files.deleteIfExists(DIR.resolve(old.storedName));
        return resumes.save(r);
    }

    @GetMapping("/api/v1/candidate/resume")
    public Resume mine(Authentication a) { return resumes.findById(a.getName()).orElse(null); }

    @GetMapping("/api/v1/candidate/resume/file")
    public ResponseEntity<byte[]> mineFile(Authentication a) throws IOException { return file(a.getName()); }

    /** A recruiter can only open resumes of people who applied to one of their own jobs. */
    @GetMapping("/api/v1/recruiter/applicants/{appId}/resume")
    public ResponseEntity<byte[]> forRecruiter(Authentication a, @PathVariable String appId) throws IOException {
        JobApplication app = apps.findById(appId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Not found"));
        jobs.findById(app.jobId).filter(j -> j.recruiterEmail.equals(a.getName()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Not found"));
        return file(app.candidateEmail);
    }

    @GetMapping("/api/admin/resume")
    public ResponseEntity<byte[]> forAdmin(@RequestParam String email) throws IOException { return file(email); }

    private ResponseEntity<byte[]> file(String email) throws IOException {
        Resume r = resumes.findById(email).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No resume uploaded"));
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(r.fileName).build().toString())
            .contentType(MediaType.APPLICATION_OCTET_STREAM).body(Files.readAllBytes(DIR.resolve(r.storedName)));
    }
}

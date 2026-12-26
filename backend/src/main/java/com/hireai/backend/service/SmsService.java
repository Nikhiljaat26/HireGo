package com.hireai.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

/** Sends SMS through Twilio when credentials are set. Replace this class to use another provider (MSG91, etc.). */
@Service
public class SmsService {
    private static final Logger log = LoggerFactory.getLogger(SmsService.class);
    @Value("${app.sms.twilio.sid:}") private String sid;
    @Value("${app.sms.twilio.token:}") private String token;
    @Value("${app.sms.twilio.from:}") private String from;
    @Value("${app.sms.default-country-code:+91}") private String countryCode;
    @Value("${app.otp.log-codes:false}") private boolean logCodes;

    public boolean configured() { return !sid.isBlank() && !token.isBlank() && !from.isBlank(); }

    /** Turns "98765 43210" into +919876543210. Numbers that already start with + are kept. */
    String normalize(String phone) {
        String p = phone == null ? "" : phone.trim();
        boolean plus = p.startsWith("+");
        String d = p.replaceAll("\\D", "");
        if (plus) return "+" + d;
        if (d.startsWith("00")) return "+" + d.substring(2);
        if (d.length() == 10) return countryCode + d;
        if (d.startsWith("0")) return countryCode + d.substring(1);
        return "+" + d;
    }

    public void send(String phone, String text) {
        String to = normalize(phone);
        if (to.length() < 8)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The phone number on this account is not valid");
        if (!configured()) {
            if (!logCodes) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "SMS is not configured on this server");
            log.warn("DEV MODE: SMS to {}: {}", to, text);
            return;
        }
        try {
            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("To", to); form.add("From", from); form.add("Body", text);
            RestClient.create().post().uri("https://api.twilio.com/2010-04-01/Accounts/" + sid + "/Messages.json")
                .headers(h -> h.setBasicAuth(sid, token)).contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form).retrieve().toBodilessEntity();
        } catch (RuntimeException e) {
            log.error("Could not send SMS", e);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not send the SMS. Try again later");
        }
    }
}

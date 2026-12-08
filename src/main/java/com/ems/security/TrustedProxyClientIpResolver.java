package com.ems.security;

import com.ems.config.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.List;

/**
 * Safely resolves client IP addresses and request client summaries without trusting arbitrary spoofed headers.
 */
@Component
@RequiredArgsConstructor
public class TrustedProxyClientIpResolver {

    private static final int MAX_IP_LENGTH = 64;
    private static final int MAX_USER_AGENT_LENGTH = 180;

    private final AppProperties appProperties;

    public String resolveClientIp(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }
        String remoteAddr = normalizeHeaderToken(request.getRemoteAddr(), MAX_IP_LENGTH);
        if (!StringUtils.hasText(remoteAddr)) {
            remoteAddr = "unknown";
        }

        if (!appProperties.getSecurity().isTrustForwardedHeaders()) {
            return remoteAddr;
        }

        if (!isTrustedProxy(remoteAddr, appProperties.getSecurity().getTrustedProxyPrefixes())) {
            return remoteAddr;
        }

        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (StringUtils.hasText(forwardedFor)) {
            String firstHop = forwardedFor.split(",")[0].trim();
            String sanitized = normalizeHeaderToken(firstHop, MAX_IP_LENGTH);
            if (StringUtils.hasText(sanitized)) {
                return sanitized;
            }
        }

        String realIp = normalizeHeaderToken(request.getHeader("X-Real-IP"), MAX_IP_LENGTH);
        return StringUtils.hasText(realIp) ? realIp : remoteAddr;
    }

    public String resolveUserAgent(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }
        String raw = request.getHeader("User-Agent");
        if (!StringUtils.hasText(raw)) {
            return "unknown";
        }
        String cleaned = raw.replaceAll("[\\r\\n\\t]+", " ").trim();
        if (cleaned.length() > MAX_USER_AGENT_LENGTH) {
            return cleaned.substring(0, MAX_USER_AGENT_LENGTH) + "...";
        }
        return cleaned;
    }

    private boolean isTrustedProxy(String remoteAddr, List<String> trustedPrefixes) {
        if (trustedPrefixes == null || trustedPrefixes.isEmpty()) {
            return false;
        }
        for (String prefix : trustedPrefixes) {
            if (StringUtils.hasText(prefix) && remoteAddr.startsWith(prefix.trim())) {
                return true;
            }
        }
        return false;
    }

    private String normalizeHeaderToken(String value, int maxLength) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        String trimmed = value.replaceAll("[^a-zA-Z0-9.:_-]", "");
        if (!StringUtils.hasText(trimmed)) {
            return null;
        }
        return trimmed.length() > maxLength ? trimmed.substring(0, maxLength) : trimmed;
    }
}

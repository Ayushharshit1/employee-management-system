package com.ems.security;

import com.ems.config.AppProperties;
import com.ems.exception.ErrorResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Sliding-window per-IP rate limiter for unauthenticated authentication, access-request, and invitation endpoints.
 */
@Component
@RequiredArgsConstructor
public class AuthRateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_MILLIS = 60_000L;

    private final AppProperties appProperties;
    private final ObjectMapper objectMapper;
    private final TrustedProxyClientIpResolver clientIpResolver;
    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();

    private static final class WindowCounter {
        private volatile long windowStartMillis;
        private final AtomicInteger count = new AtomicInteger(0);

        private WindowCounter(long now) {
            this.windowStartMillis = now;
        }
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return resolveRule(request) == null;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        RateLimitRule rule = resolveRule(request);
        if (rule == null || rule.maxAttempts() <= 0) {
            filterChain.doFilter(request, response);
            return;
        }

        String clientKey = rule.bucketPrefix() + ":" + clientIpResolver.resolveClientIp(request);
        long now = Instant.now().toEpochMilli();

        if (counters.size() > 10_000) {
            counters.entrySet().removeIf(entry -> now - entry.getValue().windowStartMillis >= WINDOW_MILLIS);
        }

        WindowCounter counter = counters.computeIfAbsent(clientKey, k -> new WindowCounter(now));
        int current;
        synchronized (counter) {
            if (now - counter.windowStartMillis >= WINDOW_MILLIS) {
                counter.windowStartMillis = now;
                counter.count.set(0);
            }
            current = counter.count.incrementAndGet();
        }

        if (current > rule.maxAttempts()) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader("Retry-After", "60");
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            ErrorResponse body = ErrorResponse.of(
                    rule.message(),
                    "RATE_LIMIT_EXCEEDED",
                    request.getRequestURI()
            );
            objectMapper.writeValue(response.getOutputStream(), body);
            return;
        }

        filterChain.doFilter(request, response);
    }

    private RateLimitRule resolveRule(HttpServletRequest request) {
        String method = request.getMethod();
        String uri = request.getRequestURI();

        if (HttpMethod.POST.matches(method) && ("/api/v1/auth/login".equals(uri) || "/api/v1/auth/refresh".equals(uri))) {
            return new RateLimitRule(
                    "auth",
                    appProperties.getSecurity().getAuthMaxAttemptsPerMinute(),
                    "Too many authentication attempts. Please wait a minute before trying again."
            );
        }

        if ((HttpMethod.POST.matches(method) && ("/api/v1/public/access-requests".equals(uri) || "/api/v1/public/invitations/accept".equals(uri)))
                || (HttpMethod.GET.matches(method) && "/api/v1/public/invitations/validate".equals(uri))) {
            return new RateLimitRule(
                    "public",
                    appProperties.getSecurity().getPublicAccessRequestMaxPerMinute(),
                    "Too many requests from this network. Please wait a minute before trying again."
            );
        }

        return null;
    }

    private record RateLimitRule(String bucketPrefix, int maxAttempts, String message) {
    }
}

package com.ems.notification.service;

import com.ems.config.AppProperties;
import com.ems.notification.dto.AccessRequestSubmittedEvent;
import com.ems.notification.dto.InvitationNotificationEvent;
import com.ems.notification.dto.LoginNotificationEvent;
import com.ems.notification.provider.NotificationProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Coordinates asynchronous, idempotent login alerts and onboarding notifications across configured providers.
 * Notification failures are isolated and never disrupt user authentication or admin workflows.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LoginNotificationService {

    private static final long DEDUPLICATION_WINDOW_SECONDS = 60L;

    private final List<NotificationProvider> providers;
    private final AppProperties appProperties;
    private final Map<String, Instant> recentDeliveryKeys = new ConcurrentHashMap<>();

    @Async
    public void notifyLoginSuccess(LoginNotificationEvent event) {
        if (event == null || !appProperties.getNotifications().isLoginEnabled()) {
            return;
        }
        String dedupKey = buildLoginDedupKey(event);
        if (isDuplicateWithinWindow(dedupKey)) {
            log.debug("Skipped duplicate login notification for key={}", dedupKey);
            return;
        }
        dispatchToEnabledProviders(provider -> provider.sendLoginAlert(event), "login alert");
    }

    @Async
    public void notifyAccessRequestSubmitted(AccessRequestSubmittedEvent event) {
        if (event == null) {
            return;
        }
        dispatchToEnabledProviders(provider -> provider.sendAccessRequestAlert(event), "access request alert");
    }

    @Async
    public void notifyInvitationIssued(InvitationNotificationEvent event) {
        if (event == null) {
            return;
        }
        dispatchToEnabledProviders(provider -> provider.sendInvitation(event), "invitation email");
    }

    private void dispatchToEnabledProviders(java.util.function.Consumer<NotificationProvider> dispatcher, String label) {
        for (NotificationProvider provider : providers) {
            try {
                if (provider.isEnabled()) {
                    dispatcher.accept(provider);
                }
            } catch (Exception ex) {
                log.warn(
                        "Notification provider={} failed delivering {}: {}",
                        provider.providerName(),
                        label,
                        ex.getMessage()
                );
            }
        }
    }

    private String buildLoginDedupKey(LoginNotificationEvent event) {
        if (StringUtils.hasText(event.correlationId())) {
            return "corr:" + event.correlationId();
        }
        long epochMinute = event.loginTimestamp().truncatedTo(ChronoUnit.MINUTES).getEpochSecond();
        return "user:" + event.userId() + ":" + epochMinute;
    }

    private boolean isDuplicateWithinWindow(String key) {
        Instant now = Instant.now();
        if (recentDeliveryKeys.size() > 5_000) {
            Instant cutoff = now.minusSeconds(DEDUPLICATION_WINDOW_SECONDS);
            recentDeliveryKeys.entrySet().removeIf(entry -> entry.getValue().isBefore(cutoff));
        }
        Instant previous = recentDeliveryKeys.putIfAbsent(key, now);
        if (previous == null) {
            return false;
        }
        if (previous.plusSeconds(DEDUPLICATION_WINDOW_SECONDS).isBefore(now)) {
            recentDeliveryKeys.put(key, now);
            return false;
        }
        return true;
    }
}

package com.ems.unit;

import com.ems.config.AppProperties;
import com.ems.notification.dto.LoginNotificationEvent;
import com.ems.notification.provider.NotificationProvider;
import com.ems.notification.service.LoginNotificationService;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Set;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class LoginNotificationServiceTest {

    @Test
    void dispatchesOncePerCorrelationIdAndIsolatesProviderFailures() {
        NotificationProvider failingProvider = mock(NotificationProvider.class);
        NotificationProvider healthyProvider = mock(NotificationProvider.class);
        when(failingProvider.providerName()).thenReturn("failing");
        when(failingProvider.isEnabled()).thenReturn(true);
        when(healthyProvider.isEnabled()).thenReturn(true);
        doThrow(new RuntimeException("SMTP timeout")).when(failingProvider).sendLoginAlert(any());

        AppProperties properties = new AppProperties();
        properties.getNotifications().setLoginEnabled(true);

        LoginNotificationService service = new LoginNotificationService(
                List.of(failingProvider, healthyProvider),
                properties
        );

        LoginNotificationEvent event = new LoginNotificationEvent(
                1L,
                "admin@ems.local",
                Set.of("ROLE_ADMIN"),
                Instant.now(),
                "127.0.0.1",
                "JUnit",
                "corr-12345"
        );

        service.notifyLoginSuccess(event);
        service.notifyLoginSuccess(event); // duplicate within dedup window

        verify(failingProvider, times(1)).sendLoginAlert(event);
        verify(healthyProvider, times(1)).sendLoginAlert(event);
    }
}

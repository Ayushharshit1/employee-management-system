package com.ems.notification.provider;

import com.ems.notification.dto.AccessRequestSubmittedEvent;
import com.ems.notification.dto.InvitationNotificationEvent;
import com.ems.notification.dto.LoginNotificationEvent;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * Safe structured log notification provider active whenever email/SMTP is disabled or supplemental logging is wanted.
 * Never logs raw invitation tokens, passwords, or secrets.
 */
@Slf4j
@Component
public class LoggingNotificationProvider implements NotificationProvider {

    @Override
    public String providerName() {
        return "structured-log";
    }

    @Override
    public boolean isEnabled() {
        return true;
    }

    @Override
    public void sendLoginAlert(LoginNotificationEvent event) {
        log.info(
                "[EMS-NOTIFICATION] Login alert userId={} email={} roles={} timestamp={} ip={} device=\"{}\" correlationId={}",
                event.userId(),
                event.userEmail(),
                event.roles(),
                event.loginTimestamp(),
                event.clientIp(),
                sanitizeLogField(event.userAgent()),
                sanitizeLogField(event.correlationId())
        );
    }

    @Override
    public void sendInvitation(InvitationNotificationEvent event) {
        log.info(
                "[EMS-NOTIFICATION] Invitation issued recipient={} name=\"{}\" role={} expiresAt={}",
                event.recipientEmail(),
                sanitizeLogField(event.fullName()),
                event.assignedRole(),
                event.expiresAt()
        );
    }

    @Override
    public void sendAccessRequestAlert(AccessRequestSubmittedEvent event) {
        log.info(
                "[EMS-NOTIFICATION] Access request submitted requestId={} email={} name=\"{}\" org=\"{}\" submittedAt={}",
                event.requestId(),
                event.requesterEmail(),
                sanitizeLogField(event.requesterName()),
                sanitizeLogField(event.organization()),
                event.submittedAt()
        );
    }

    private String sanitizeLogField(String value) {
        if (value == null) {
            return "";
        }
        return value.replaceAll("[\\r\\n\"\\\\]+", " ").trim();
    }
}

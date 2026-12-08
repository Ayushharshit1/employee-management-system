package com.ems.notification.provider;

import com.ems.config.AppProperties;
import com.ems.notification.dto.AccessRequestSubmittedEvent;
import com.ems.notification.dto.InvitationNotificationEvent;
import com.ems.notification.dto.LoginNotificationEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * Optional SMTP email provider activated only when JavaMailSender and SMTP host are configured.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class EmailNotificationProvider implements NotificationProvider {

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final AppProperties appProperties;

    @Value("${spring.mail.host:}")
    private String mailHost;

    @Override
    public String providerName() {
        return "smtp-email";
    }

    @Override
    public boolean isEnabled() {
        return StringUtils.hasText(mailHost) && mailSenderProvider.getIfAvailable() != null;
    }

    @Override
    public void sendLoginAlert(LoginNotificationEvent event) {
        String adminEmail = appProperties.getNotifications().getAdminEmail();
        if (!StringUtils.hasText(adminEmail)) {
            return;
        }
        String subject = "[Enterprise EMS] User Sign-In Alert: " + event.userEmail();
        String body = """
                Enterprise EMS recorded a user sign-in event.

                User: %s
                User ID: %s
                Roles: %s
                Timestamp (UTC): %s
                Client IP: %s
                Device / User-Agent: %s
                Correlation ID: %s
                """.formatted(
                event.userEmail(),
                event.userId(),
                event.roles(),
                event.loginTimestamp(),
                event.clientIp(),
                event.userAgent(),
                event.correlationId() != null ? event.correlationId() : "n/a"
        );
        sendEmail(adminEmail, subject, body);
    }

    @Override
    public void sendInvitation(InvitationNotificationEvent event) {
        if (!StringUtils.hasText(event.recipientEmail())) {
            return;
        }
        String subject = "[Enterprise EMS] Your Account Invitation";
        String body = """
                Hello %s,

                Your request to access Enterprise EMS has been approved.
                Assigned Role: %s

                Use the single-use setup link below to choose your password before %s (UTC):
                %s

                This link does not log you in automatically and can only be used once.
                If you did not request access, you can ignore this message.
                """.formatted(
                event.fullName(),
                event.assignedRole(),
                event.expiresAt(),
                event.inviteLink()
        );
        sendEmail(event.recipientEmail(), subject, body);
    }

    @Override
    public void sendAccessRequestAlert(AccessRequestSubmittedEvent event) {
        String adminEmail = appProperties.getNotifications().getAdminEmail();
        if (!StringUtils.hasText(adminEmail)) {
            return;
        }
        String subject = "[Enterprise EMS] New Access Request Pending Review";
        String body = """
                A new visitor has requested access to Enterprise EMS.

                Request ID: %s
                Name: %s
                Email: %s
                Organization: %s
                Submitted (UTC): %s

                Review in Admin Access Requests: %s/access-requests
                """.formatted(
                event.requestId(),
                event.requesterName(),
                event.requesterEmail(),
                StringUtils.hasText(event.organization()) ? event.organization() : "N/A",
                event.submittedAt(),
                appProperties.getNotifications().getAppBaseUrl()
        );
        sendEmail(adminEmail, subject, body);
    }

    private void sendEmail(String recipient, String subject, String body) {
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (sender == null || !StringUtils.hasText(mailHost)) {
            return;
        }
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(appProperties.getNotifications().getFromEmail());
        message.setTo(recipient);
        message.setSubject(subject);
        message.setText(body);
        sender.send(message);
        log.debug("Dispatched EMS email notification subject=\"{}\" to={}", subject, recipient);
    }
}

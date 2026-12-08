package com.ems.notification.provider;

import com.ems.notification.dto.AccessRequestSubmittedEvent;
import com.ems.notification.dto.InvitationNotificationEvent;
import com.ems.notification.dto.LoginNotificationEvent;

/**
 * Pluggable channel abstraction for administrative notifications and user onboarding emails.
 */
public interface NotificationProvider {

    String providerName();

    boolean isEnabled();

    void sendLoginAlert(LoginNotificationEvent event);

    void sendInvitation(InvitationNotificationEvent event);

    void sendAccessRequestAlert(AccessRequestSubmittedEvent event);
}

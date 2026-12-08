package com.ems.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.util.ArrayList;
import java.util.List;

/**
 * Strongly-typed configuration bound from {@code app.*} properties in application.yml.
 */
@Getter
@Setter
@Validated
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    @Valid
    private Jwt jwt = new Jwt();

    @Valid
    private Cors cors = new Cors();

    @Valid
    private Leave leave = new Leave();

    private BootstrapAdmin bootstrapAdmin = new BootstrapAdmin();

    private DevSeed devSeed = new DevSeed();

    private Security security = new Security();

    private Notifications notifications = new Notifications();

    private Invitations invitations = new Invitations();

    @Getter
    @Setter
    public static class Jwt {
        @NotBlank(message = "JWT_SECRET must be configured")
        private String secret;

        @Positive
        private long accessTokenExpirationMs = 900_000L; // 15 minutes

        @Positive
        private long refreshTokenExpirationMs = 604_800_000L; // 7 days
    }

    @Getter
    @Setter
    public static class Cors {
        private List<String> allowedOrigins = new ArrayList<>();
    }

    @Getter
    @Setter
    public static class Leave {
        private boolean allowPastDates = false;
        private boolean allowNegativeBalance = false;
        private boolean excludeWeekends = false;
        private double defaultCasualQuota = 12.0;
        private double defaultSickQuota = 10.0;
        private double defaultEarnedQuota = 15.0;
    }

    @Getter
    @Setter
    public static class BootstrapAdmin {
        private String email;
        private String password;
    }

    @Getter
    @Setter
    public static class DevSeed {
        private boolean enabled = false;
        private String userPassword;
    }

    @Getter
    @Setter
    public static class Security {
        private int authMaxAttemptsPerMinute = 30;
        private int publicAccessRequestMaxPerMinute = 10;
        private boolean trustForwardedHeaders = false;
        private List<String> trustedProxyPrefixes = new ArrayList<>(List.of("127.0.0.1", "::1", "0:0:0:0:0:0:0:1"));
    }

    @Getter
    @Setter
    public static class Notifications {
        private boolean loginEnabled = true;
        private String adminEmail = "";
        private String fromEmail = "noreply@ems.local";
        private String appBaseUrl = "http://localhost:3000";
    }

    @Getter
    @Setter
    public static class Invitations {
        @Positive
        private long expirationHours = 24L;
    }
}

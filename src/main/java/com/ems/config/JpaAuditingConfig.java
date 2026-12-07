package com.ems.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

/**
 * Isolated from {@link com.ems.EmsApplication} so {@code @WebMvcTest} slice tests
 * do not fail looking for JPA metamodel beans.
 */
@Configuration
@EnableJpaAuditing
public class JpaAuditingConfig {
}

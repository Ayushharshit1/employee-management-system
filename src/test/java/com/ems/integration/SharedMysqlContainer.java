package com.ems.integration;

import org.testcontainers.containers.MySQLContainer;

/**
 * Lazy singleton MySQL 8 Testcontainer shared across integration and repository tests
 * when running with Testcontainers (default) rather than local MySQL.
 */
public final class SharedMysqlContainer {

    private static volatile MySQLContainer<?> instance;

    private SharedMysqlContainer() {
    }

    public static MySQLContainer<?> getInstance() {
        if (instance == null) {
            synchronized (SharedMysqlContainer.class) {
                if (instance == null) {
                    MySQLContainer<?> container = new MySQLContainer<>("mysql:8.0");
                    container.start();
                    instance = container;
                }
            }
        }
        return instance;
    }
}

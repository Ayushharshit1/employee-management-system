package com.ems.integration;

import org.springframework.test.context.ActiveProfilesResolver;

/**
 * Activates {@code localtest} alongside {@code test} only when {@code -Dems.test.local-mysql=true} is passed.
 */
public class LocalMysqlAwareProfilesResolver implements ActiveProfilesResolver {

    @Override
    public String[] resolve(Class<?> testClass) {
        if (Boolean.getBoolean("ems.test.local-mysql")) {
            return new String[]{"test", "localtest"};
        }
        return new String[]{"test"};
    }
}

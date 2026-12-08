package com.ems.unit;

import com.ems.config.AppProperties;
import com.ems.security.AuthRateLimitFilter;
import com.ems.security.TrustedProxyClientIpResolver;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

class AuthRateLimitFilterTest {

    @Test
    void enforcesPerIpRateLimitOnLoginAndSkipsOtherEndpoints() throws Exception {
        AppProperties props = new AppProperties();
        props.getSecurity().setAuthMaxAttemptsPerMinute(2);
        AuthRateLimitFilter filter = new AuthRateLimitFilter(
                props,
                new ObjectMapper().findAndRegisterModules(),
                new TrustedProxyClientIpResolver(props)
        );
        FilterChain chain = mock(FilterChain.class);

        for (int i = 0; i < 2; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/v1/auth/login");
            req.setRemoteAddr("10.0.0.5");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(req, res, chain);
            assertThat(res.getStatus()).isEqualTo(200);
        }

        MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        blockedReq.setRemoteAddr("10.0.0.5");
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();
        filter.doFilter(blockedReq, blockedRes, chain);

        assertThat(blockedRes.getStatus()).isEqualTo(429);
        assertThat(blockedRes.getHeader("Retry-After")).isEqualTo("60");
        assertThat(blockedRes.getContentAsString()).contains("RATE_LIMIT_EXCEEDED");

        // Non-auth endpoints are not rate limited by AuthRateLimitFilter
        MockHttpServletRequest employeesReq = new MockHttpServletRequest("GET", "/api/v1/employees");
        employeesReq.setRemoteAddr("10.0.0.5");
        MockHttpServletResponse employeesRes = new MockHttpServletResponse();
        filter.doFilter(employeesReq, employeesRes, chain);

        verify(chain, times(3)).doFilter(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any());
    }

    @Test
    void rateLimitsPublicAccessRequestsAndIgnoresUntrustedForwardedForHeaders() throws Exception {
        AppProperties props = new AppProperties();
        props.getSecurity().setPublicAccessRequestMaxPerMinute(1);
        props.getSecurity().setTrustForwardedHeaders(false);
        AuthRateLimitFilter filter = new AuthRateLimitFilter(
                props,
                new ObjectMapper().findAndRegisterModules(),
                new TrustedProxyClientIpResolver(props)
        );
        FilterChain chain = mock(FilterChain.class);

        MockHttpServletRequest first = new MockHttpServletRequest("POST", "/api/v1/public/access-requests");
        first.setRemoteAddr("198.51.100.9");
        first.addHeader("X-Forwarded-For", "1.1.1.1");
        MockHttpServletResponse firstRes = new MockHttpServletResponse();
        filter.doFilter(first, firstRes, chain);
        assertThat(firstRes.getStatus()).isEqualTo(200);

        MockHttpServletRequest secondWithSpoofedHeader = new MockHttpServletRequest("POST", "/api/v1/public/access-requests");
        secondWithSpoofedHeader.setRemoteAddr("198.51.100.9");
        secondWithSpoofedHeader.addHeader("X-Forwarded-For", "2.2.2.2");
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();
        filter.doFilter(secondWithSpoofedHeader, blockedRes, chain);
        assertThat(blockedRes.getStatus()).isEqualTo(429);
        assertThat(blockedRes.getContentAsString()).contains("RATE_LIMIT_EXCEEDED");
    }
}

package com.resolvex.conversation.widget;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.resolvex.common.web.ApiException;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Fixed-window limiter for the public widget API. Per instance: with N replicas the effective limit is up
 * to N times higher; move the counters to Redis if that matters.
 */
@Component
public class RateLimiter {

    private final Cache<String, AtomicInteger> windows = Caffeine.newBuilder()
            .expireAfterWrite(Duration.ofMinutes(1))
            .maximumSize(200_000)
            .build();

    public void check(String key, int perMinute) {
        AtomicInteger count = windows.get(key, k -> new AtomicInteger());
        if (count.incrementAndGet() > perMinute) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "rate_limited",
                    "Too many requests. Please wait a moment and try again.");
        }
    }
}

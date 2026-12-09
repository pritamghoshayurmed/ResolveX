package com.resolvex.accounts.webhooks;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class WebhookSenderTest {

    private final WebhookSender sender = new WebhookSender(false);

    @Test
    void signsWithHmacSha256() {
        // RFC-style known vector for HMAC-SHA256.
        assertEquals("f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8",
                WebhookSender.sign("key", "The quick brown fox jumps over the lazy dog"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"http://127.0.0.1/hook", "http://localhost:8101/x", "http://10.0.0.5/x",
            "http://169.254.169.254/latest/meta-data", "http://[::1]/x", "ftp://example.com/x",
            "https://user:pass@example.com/x", "not a url"})
    void rejectsUnsafeUrls(String url) {
        assertThrows(IllegalArgumentException.class, () -> sender.validate(url));
    }

    @Test
    void privateTargetsCanBeAllowedForLocalDevelopment() {
        new WebhookSender(true).validate("http://127.0.0.1:9000/hook");
    }

    @Test
    void sendReportsBlockedUrlWithoutCallingIt() {
        WebhookSender.Result result = sender.send("http://127.0.0.1:1/hook", "s", UUID.randomUUID(), "x", "{}");
        assertFalse(result.ok());
        assertTrue(result.error().contains("public address"));
    }

    @Test
    void subscriptionMatching() {
        assertTrue(WebhookEvents.subscribed(List.of("*"), "ticket.created"));
        assertTrue(WebhookEvents.subscribed(List.of("ticket.created"), "ticket.created"));
        assertFalse(WebhookEvents.subscribed(List.of("call.ended"), "ticket.created"));
        assertFalse(WebhookEvents.isKnown("organization.created"));
    }
}

package com.resolvex.accounts.webhooks;

import com.resolvex.common.net.PublicAddresses;
import java.io.IOException;
import java.net.InetAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Locale;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Sends one signed webhook request. SSRF-guarded like knowledge ingestion: http(s) only, every resolved
 * address must be public (unless private targets are explicitly allowed for local development), and
 * redirects are never followed.
 *
 * <p>Signature: {@code X-ResolveX-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, t + "." + body)>}.
 */
@Component
public class WebhookSender {

    public record Result(boolean ok, Integer statusCode, String error, long durationMs) {
    }

    private final HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();
    private final boolean allowPrivate;

    public WebhookSender(@Value("${resolvex.webhooks.allow-private-urls:false}") boolean allowPrivate) {
        this.allowPrivate = allowPrivate;
    }

    /** Throws IllegalArgumentException with a user-facing message when the URL may not be called. */
    public URI validate(String url) {
        URI uri;
        try {
            uri = URI.create(url.trim());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Enter a valid URL.");
        }
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!scheme.equals("https") && !scheme.equals("http")) {
            throw new IllegalArgumentException("Webhook URLs must start with https:// or http://.");
        }
        if (uri.getHost() == null || uri.getHost().isBlank()) {
            throw new IllegalArgumentException("Webhook URL has no host.");
        }
        if (uri.getUserInfo() != null) {
            throw new IllegalArgumentException("Webhook URLs cannot contain credentials.");
        }
        if (!allowPrivate) {
            try {
                for (InetAddress address : InetAddress.getAllByName(uri.getHost())) {
                    if (!PublicAddresses.isPublic(address)) {
                        throw new IllegalArgumentException("Webhook URL must point to a public address.");
                    }
                }
            } catch (java.net.UnknownHostException e) {
                throw new IllegalArgumentException("Webhook host could not be resolved.");
            }
        }
        return uri;
    }

    public Result send(String url, String secret, UUID deliveryId, String eventType, String body) {
        long started = System.nanoTime();
        try {
            URI uri = validate(url);
            String timestamp = Long.toString(System.currentTimeMillis() / 1000);
            HttpRequest request = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json")
                    .header("User-Agent", "ResolveX-Webhooks/1.0")
                    .header("X-ResolveX-Event", eventType)
                    .header("X-ResolveX-Delivery", deliveryId.toString())
                    .header("X-ResolveX-Signature", "t=" + timestamp + ",v1=" + sign(secret, timestamp + "." + body))
                    .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
                    .build();
            HttpResponse<Void> response = client.send(request, HttpResponse.BodyHandlers.discarding());
            int status = response.statusCode();
            boolean ok = status >= 200 && status < 300;
            return new Result(ok, status, ok ? null : "Endpoint returned HTTP " + status, elapsed(started));
        } catch (IllegalArgumentException e) {
            return new Result(false, null, e.getMessage(), elapsed(started));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new Result(false, null, "Interrupted", elapsed(started));
        } catch (IOException e) {
            String reason = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
            return new Result(false, null, truncate("Request failed: " + reason), elapsed(started));
        }
    }

    static String sign(String secret, String payload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    private static long elapsed(long startedNanos) {
        return (System.nanoTime() - startedNanos) / 1_000_000;
    }

    private static String truncate(String value) {
        return value.length() > 300 ? value.substring(0, 300) : value;
    }
}

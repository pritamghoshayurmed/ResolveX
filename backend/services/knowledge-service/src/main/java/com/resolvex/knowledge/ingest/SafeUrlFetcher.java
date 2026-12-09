package com.resolvex.knowledge.ingest;

import com.resolvex.common.net.PublicAddresses;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Locale;
import java.util.Set;

/**
 * Fetches customer-supplied URLs for ingestion with SSRF protection: http(s) only, optional host
 * allow-list, every resolved address must be public (no loopback, private, link-local - which covers cloud
 * metadata endpoints - CGNAT or multicast), redirects are followed manually and re-validated, and both time
 * and size are capped.
 */
public class SafeUrlFetcher {

    public record Fetched(byte[] body, String contentType, String finalUrl) {
    }

    private static final int MAX_REDIRECTS = 3;
    private static final int MAX_BYTES = 10 * 1024 * 1024;

    private final HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();
    private final Set<String> allowedHosts;

    public SafeUrlFetcher(Set<String> allowedHosts) {
        this.allowedHosts = allowedHosts;
    }

    public Fetched fetch(String url) throws IOException, InterruptedException {
        URI uri = URI.create(url.trim());
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            validate(uri);
            HttpRequest request = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofSeconds(15))
                    .header("User-Agent", "ResolveX-KnowledgeBot/1.0")
                    .header("Accept", "text/html,text/plain,application/pdf;q=0.9,*/*;q=0.5")
                    .GET()
                    .build();
            HttpResponse<InputStream> response = client.send(request, HttpResponse.BodyHandlers.ofInputStream());
            int status = response.statusCode();
            if (status >= 300 && status < 400) {
                response.body().close();
                String location = response.headers().firstValue("location")
                        .orElseThrow(() -> new IOException("Redirect without location"));
                uri = uri.resolve(location);
                continue;
            }
            if (status != 200) {
                response.body().close();
                throw new IOException("URL returned HTTP " + status);
            }
            try (InputStream in = response.body()) {
                byte[] body = in.readNBytes(MAX_BYTES + 1);
                if (body.length > MAX_BYTES) {
                    throw new IOException("Page is larger than " + (MAX_BYTES / 1024 / 1024) + " MB");
                }
                return new Fetched(body, response.headers().firstValue("content-type").orElse(""), uri.toString());
            }
        }
        throw new IOException("Too many redirects");
    }

    void validate(URI uri) throws UnknownHostException {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!scheme.equals("http") && !scheme.equals("https")) {
            throw new IllegalArgumentException("Only http and https URLs can be ingested.");
        }
        if (uri.getHost() == null || uri.getHost().isBlank()) {
            throw new IllegalArgumentException("URL has no host.");
        }
        String host = uri.getHost().toLowerCase(Locale.ROOT);
        if (!allowedHosts.isEmpty() && allowedHosts.stream().noneMatch(h -> host.equals(h) || host.endsWith("." + h))) {
            throw new IllegalArgumentException("Host is not in the ingestion allow-list.");
        }
        for (InetAddress address : InetAddress.getAllByName(host)) {
            if (!isPublic(address)) {
                throw new IllegalArgumentException("URL resolves to a non-public address.");
            }
        }
    }

    static boolean isPublic(InetAddress a) {
        return PublicAddresses.isPublic(a);
    }
}

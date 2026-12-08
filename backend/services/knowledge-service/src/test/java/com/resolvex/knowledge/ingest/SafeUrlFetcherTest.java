package com.resolvex.knowledge.ingest;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.InetAddress;
import java.net.URI;
import java.util.Set;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class SafeUrlFetcherTest {

    @ParameterizedTest
    @ValueSource(strings = {"127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1",
            "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:169.254.169.254"})
    void blocksNonPublicAddresses(String ip) throws Exception {
        assertFalse(SafeUrlFetcher.isPublic(InetAddress.getByName(ip)), ip);
    }

    @ParameterizedTest
    @ValueSource(strings = {"8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"})
    void allowsPublicAddresses(String ip) throws Exception {
        assertTrue(SafeUrlFetcher.isPublic(InetAddress.getByName(ip)), ip);
    }

    @ParameterizedTest
    @ValueSource(strings = {"file:///etc/passwd", "ftp://example.com/x", "gopher://example.com",
            "http://127.0.0.1:8101/internal/x", "http://localhost/"})
    void rejectsUnsafeUrls(String url) {
        SafeUrlFetcher fetcher = new SafeUrlFetcher(Set.of());
        assertThrows(IllegalArgumentException.class, () -> fetcher.validate(URI.create(url)));
    }

    @ParameterizedTest
    @ValueSource(strings = {"https://evil.example.org/page"})
    void enforcesAllowList(String url) {
        SafeUrlFetcher fetcher = new SafeUrlFetcher(Set.of("docs.acme.example"));
        assertThrows(IllegalArgumentException.class, () -> fetcher.validate(URI.create(url)));
    }
}

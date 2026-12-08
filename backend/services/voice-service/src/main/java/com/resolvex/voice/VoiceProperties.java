package com.resolvex.voice;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "resolvex.voice")
public record VoiceProperties(String livekitUrl, String livekitApiKey, String livekitApiSecret, String agentName,
                              String sipOutboundTrunkId, Duration testSessionTtl) {

    /** LiveKit's server APIs are HTTP; clients connect over WebSocket to the same host. */
    public String httpUrl() {
        return livekitUrl.replaceFirst("^ws", "http");
    }
}

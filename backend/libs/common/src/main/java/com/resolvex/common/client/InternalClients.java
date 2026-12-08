package com.resolvex.common.client;

import com.resolvex.common.json.Json;
import com.resolvex.common.security.InternalTokenFilter;
import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.http.converter.json.JacksonJsonHttpMessageConverter;
import org.springframework.web.client.RestClient;

/**
 * Builds {@link RestClient}s for {@code /internal/**} calls between services: shared token header,
 * snake_case JSON and tight timeouts so a slow dependency fails fast instead of piling up threads.
 */
public class InternalClients {

    private final String internalToken;

    public InternalClients(String internalToken) {
        this.internalToken = internalToken;
    }

    public RestClient create(String baseUrl, Duration readTimeout) {
        HttpClient http = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(3))
                .version(HttpClient.Version.HTTP_1_1)
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(readTimeout);
        return RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .defaultHeader(InternalTokenFilter.HEADER, internalToken == null ? "" : internalToken)
                .configureMessageConverters(c -> c.withJsonConverter(new JacksonJsonHttpMessageConverter(Json.MAPPER)))
                .build();
    }
}

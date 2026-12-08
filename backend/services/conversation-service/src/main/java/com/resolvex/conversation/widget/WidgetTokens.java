package com.resolvex.conversation.widget;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.resolvex.common.web.ApiException;
import com.resolvex.conversation.ConversationProperties;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Short-lived HS256 tokens that scope an anonymous visitor to exactly one conversation. They carry the
 * widget's public key (an identifier, not a secret) so each request can be re-checked against the live
 * widget: disabling the widget or rotating its key cuts off existing sessions.
 */
@Component
public class WidgetTokens {

    public record WidgetClaims(UUID orgId, UUID widgetId, UUID agentId, UUID conversationId, UUID contactId,
                               String publicKey) {
    }

    private static final String TYPE = "widget_session";

    private final byte[] secret;
    private final ConversationProperties props;

    public WidgetTokens(ConversationProperties props) {
        this.props = props;
        this.secret = props.widgetSessionSecret().getBytes(StandardCharsets.UTF_8);
        if (secret.length < 32) {
            throw new IllegalStateException("WIDGET_SESSION_SECRET must be at least 32 characters");
        }
    }

    public record Issued(String token, Instant expiresAt) {
    }

    public Issued issue(WidgetClaims claims) {
        Instant now = Instant.now();
        Instant expires = now.plus(props.widgetSessionTtl());
        JWTClaimsSet set = new JWTClaimsSet.Builder()
                .subject(claims.conversationId().toString())
                .issueTime(Date.from(now))
                .expirationTime(Date.from(expires))
                .claim("typ", TYPE)
                .claim("org", claims.orgId().toString())
                .claim("wid", claims.widgetId().toString())
                .claim("aid", claims.agentId().toString())
                .claim("ctc", claims.contactId().toString())
                .claim("pk", claims.publicKey())
                .build();
        try {
            SignedJWT jwt = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), set);
            jwt.sign(new MACSigner(secret));
            return new Issued(jwt.serialize(), expires);
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        }
    }

    public WidgetClaims verify(String token) {
        if (token == null || token.isBlank()) {
            throw ApiException.unauthorized("Widget session required.");
        }
        try {
            SignedJWT jwt = SignedJWT.parse(token);
            if (!JWSAlgorithm.HS256.equals(jwt.getHeader().getAlgorithm()) || !jwt.verify(new MACVerifier(secret))) {
                throw ApiException.unauthorized("Invalid widget session.");
            }
            JWTClaimsSet c = jwt.getJWTClaimsSet();
            if (!TYPE.equals(c.getStringClaim("typ")) || c.getExpirationTime() == null
                    || c.getExpirationTime().toInstant().isBefore(Instant.now())) {
                throw ApiException.unauthorized("Widget session expired. Please reload the chat.");
            }
            return new WidgetClaims(UUID.fromString(c.getStringClaim("org")), UUID.fromString(c.getStringClaim("wid")),
                    UUID.fromString(c.getStringClaim("aid")), UUID.fromString(c.getSubject()),
                    UUID.fromString(c.getStringClaim("ctc")), c.getStringClaim("pk"));
        } catch (ParseException | JOSEException | IllegalArgumentException e) {
            throw ApiException.unauthorized("Invalid widget session.");
        }
    }
}

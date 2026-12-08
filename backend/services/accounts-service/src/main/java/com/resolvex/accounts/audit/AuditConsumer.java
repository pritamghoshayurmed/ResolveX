package com.resolvex.accounts.audit;

import com.resolvex.accounts.store.AuditStore;
import com.resolvex.accounts.store.RefreshTokenStore;
import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.events.EventEnvelope;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Persists audit events published by every service (accounts-service owns the audit log). */
@Component
public class AuditConsumer {

    private static final Logger log = LoggerFactory.getLogger(AuditConsumer.class);

    private final AuditStore audit;
    private final RefreshTokenStore refreshTokens;

    public AuditConsumer(AuditStore audit, RefreshTokenStore refreshTokens) {
        this.audit = audit;
        this.refreshTokens = refreshTokens;
    }

    @KafkaListener(topics = Topics.AUDIT, groupId = "accounts-service.audit")
    public void onAudit(String message) {
        EventEnvelope envelope = EventEnvelope.parse(message);
        if (!EventTypes.AUDIT_RECORDED.equals(envelope.type())) {
            return;
        }
        AuditEvent event = envelope.payloadAs(AuditEvent.class);
        if (event.orgId() == null) {
            log.debug("Skipping audit event {} without org", envelope.id());
            return;
        }
        audit.insert(envelope.id(), event, envelope.source(), envelope.occurredAt());
    }

    @Scheduled(cron = "0 41 * * * *")
    public void purgeExpiredRefreshTokens() {
        refreshTokens.purgeExpired();
    }
}

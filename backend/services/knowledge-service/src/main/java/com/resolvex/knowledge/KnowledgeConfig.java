package com.resolvex.knowledge;

import com.resolvex.common.events.EventEnvelope;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.IdempotencyGuard;
import com.resolvex.common.events.Topics;
import com.resolvex.knowledge.store.SqlVectorIndex;
import com.resolvex.knowledge.store.VectorIndex;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Configuration(proxyBeanMethods = false)
public class KnowledgeConfig {

    @Bean
    VectorIndex vectorIndex(JdbcClient jdbc, KnowledgeProperties props) {
        boolean pgvector = !"array".equalsIgnoreCase(props.vectorStore());
        return new SqlVectorIndex(jdbc, pgvector);
    }

    /** Gives every new organization a starter knowledge base. */
    @Component
    static class OrganizationEventsConsumer {

        private final KnowledgeService knowledge;
        private final IdempotencyGuard idempotency;

        OrganizationEventsConsumer(KnowledgeService knowledge, IdempotencyGuard idempotency) {
            this.knowledge = knowledge;
            this.idempotency = idempotency;
        }

        @KafkaListener(topics = Topics.ORGANIZATIONS, groupId = "knowledge-service.organizations")
        @Transactional
        public void onEvent(String message) {
            EventEnvelope envelope = EventEnvelope.parse(message);
            if (EventTypes.ORG_CREATED.equals(envelope.type())
                    && idempotency.firstTime(envelope.id(), "knowledge.provision")) {
                knowledge.provisionDefault(envelope.orgId());
            }
        }
    }
}

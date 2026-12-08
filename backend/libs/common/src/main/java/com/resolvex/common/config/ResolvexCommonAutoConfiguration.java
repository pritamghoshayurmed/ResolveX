package com.resolvex.common.config;

import com.resolvex.common.client.InternalClients;
import com.resolvex.common.events.EventPublisher;
import com.resolvex.common.events.IdempotencyGuard;
import com.resolvex.common.events.OutboxRelay;
import com.resolvex.common.events.Topics;
import com.resolvex.common.security.ResolvexSecurityConfiguration;
import com.resolvex.common.security.ResolvexSecurityProperties;
import com.resolvex.common.web.GlobalExceptionHandler;
import com.resolvex.common.web.RequestIdFilter;
import java.util.ArrayList;
import java.util.List;
import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.core.Ordered;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.KafkaAdmin;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.CommonErrorHandler;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.backoff.ExponentialBackOff;

/** Wires the shared building blocks into every servlet-based ResolveX service. */
@AutoConfiguration
@EnableScheduling
@Import({ResolvexSecurityConfiguration.class, GlobalExceptionHandler.class})
public class ResolvexCommonAutoConfiguration {

    @Bean
    FilterRegistrationBean<RequestIdFilter> requestIdFilter() {
        FilterRegistrationBean<RequestIdFilter> registration = new FilterRegistrationBean<>(new RequestIdFilter());
        registration.setOrder(Ordered.HIGHEST_PRECEDENCE);
        return registration;
    }

    @Bean
    EventPublisher eventPublisher(JdbcTemplate jdbc, @Value("${spring.application.name}") String source) {
        return new EventPublisher(jdbc, source);
    }

    @Bean
    IdempotencyGuard idempotencyGuard(JdbcTemplate jdbc) {
        return new IdempotencyGuard(jdbc);
    }

    @Bean
    OutboxRelay outboxRelay(JdbcTemplate jdbc, KafkaTemplate<String, String> kafka, TransactionTemplate tx) {
        return new OutboxRelay(jdbc, kafka, tx);
    }

    @Bean
    InternalClients internalClients(ResolvexSecurityProperties props) {
        return new InternalClients(props.internalToken());
    }

    /** Topics (and their dead-letter topics) are declared once here and created idempotently on startup. */
    @Bean
    KafkaAdmin.NewTopics resolvexTopics(@Value("${resolvex.kafka.partitions:3}") int partitions,
                                        @Value("${resolvex.kafka.replication-factor:1}") short replicas) {
        List<NewTopic> topics = new ArrayList<>();
        for (String name : Topics.ALL) {
            topics.add(TopicBuilder.name(name).partitions(partitions).replicas(replicas).build());
            topics.add(TopicBuilder.name(name + "-dlt").partitions(partitions).replicas(replicas).build());
        }
        return new KafkaAdmin.NewTopics(topics.toArray(NewTopic[]::new));
    }

    /** Retries a failing record with backoff, then parks it on {@code <topic>-dlt} instead of blocking the partition. */
    @Bean
    CommonErrorHandler kafkaErrorHandler(KafkaTemplate<String, String> kafka) {
        DeadLetterPublishingRecoverer recoverer = new DeadLetterPublishingRecoverer(kafka,
                (record, ex) -> new org.apache.kafka.common.TopicPartition(record.topic() + "-dlt", record.partition()));
        ExponentialBackOff backOff = new ExponentialBackOff(500L, 2.0);
        backOff.setMaxElapsedTime(15_000L);
        return new DefaultErrorHandler(recoverer, backOff);
    }
}

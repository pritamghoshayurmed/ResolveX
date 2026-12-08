package com.resolvex.voice;

import com.resolvex.common.agent.RuntimeContracts.AgentRuntime;
import com.resolvex.common.client.InternalClients;
import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.events.EventPublisher;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import com.resolvex.common.json.Json;
import com.resolvex.common.security.CurrentUser;
import com.resolvex.common.web.ApiException;
import com.resolvex.voice.CallStore.CallRow;
import com.resolvex.voice.Dtos.CallDetail;
import com.resolvex.voice.Dtos.CallDto;
import com.resolvex.voice.Dtos.CallEvent;
import com.resolvex.voice.Dtos.CallRuntime;
import com.resolvex.voice.Dtos.InboundCallRequest;
import com.resolvex.voice.Dtos.OutboundCallRequest;
import com.resolvex.voice.Dtos.PhoneNumberDto;
import com.resolvex.voice.Dtos.PhoneNumberRequest;
import com.resolvex.voice.Dtos.VoiceSession;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import livekit.LivekitModels.ParticipantInfo;
import livekit.LivekitWebhook.WebhookEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Voice control plane. Media never touches this service: LiveKit carries audio between the caller (WebRTC
 * or SIP via Twilio) and the voice worker; this service creates rooms, dispatches the worker, serves it the
 * published agent config, and records the call lifecycle from worker events and LiveKit webhooks.
 */
@Service
public class VoiceService {

    private static final Logger log = LoggerFactory.getLogger(VoiceService.class);

    private final CallStore calls;
    private final LiveKitGateway livekit;
    private final EventPublisher events;
    private final TransactionTemplate tx;
    private final VoiceProperties props;
    private final RestClient agents;
    private final RestClient knowledge;

    public VoiceService(CallStore calls, LiveKitGateway livekit, EventPublisher events, TransactionTemplate tx,
                        VoiceProperties props, InternalClients clients,
                        @Value("${resolvex.services.agent-url}") String agentUrl,
                        @Value("${resolvex.services.knowledge-url}") String knowledgeUrl) {
        this.calls = calls;
        this.livekit = livekit;
        this.events = events;
        this.tx = tx;
        this.props = props;
        this.agents = clients.create(agentUrl, Duration.ofSeconds(5));
        this.knowledge = clients.create(knowledgeUrl, Duration.ofSeconds(8));
    }

    // ------------------------------------------------------------------ dashboard

    /** A browser test call: the dashboard joins a LiveKit room with the returned token; the worker joins too. */
    public VoiceSession testSession(CurrentUser user, UUID agentId) {
        AgentRuntime agent = voiceAgent(user.orgId(), agentId);
        UUID callId = UUID.randomUUID();
        String room = "test-" + callId;
        tx.executeWithoutResult(s -> {
            calls.insert(callId, user.orgId(), agent.agentId(), agent.versionId(), "test", "queued", null, null, room,
                    user.userId());
            events.audit(AuditEvent.by(user, "voice.test_call_started", "call", callId, Map.of("agent_id", agentId)));
        });
        startRoom(callId, room, user.orgId(), agent, "test");
        String token = livekit.participantToken(room, "user-" + user.userId(), user.name(), props.testSessionTtl());
        return new VoiceSession(room, livekit.clientUrl(), token, callId);
    }

    public CallDto outbound(CurrentUser user, OutboundCallRequest request) {
        livekit.requireOutboundTrunk();
        AgentRuntime agent = voiceAgent(user.orgId(), request.agentId());
        if (request.fromNumber() != null && calls.numberOrg(request.fromNumber()).filter(user.orgId()::equals).isEmpty()) {
            throw ApiException.validation("from_number", "This number does not belong to your workspace.");
        }
        UUID callId = UUID.randomUUID();
        String room = "out-" + callId;
        tx.executeWithoutResult(s -> {
            calls.insert(callId, user.orgId(), agent.agentId(), agent.versionId(), "outbound", "queued",
                    request.fromNumber(), request.toNumber(), room, user.userId());
            events.audit(AuditEvent.by(user, "voice.outbound_call", "call", callId,
                    Map.of("to_number", request.toNumber())));
        });
        startRoom(callId, room, user.orgId(), agent, "outbound");
        try {
            String participant = livekit.dialOut(room, request.toNumber(), request.fromNumber(), metadata(callId, user.orgId(), agent, "outbound"));
            tx.executeWithoutResult(s -> calls.setSipParticipant(callId, participant));
        } catch (ApiException e) {
            fail(callId, "dial_failed");
            throw e;
        }
        return calls.findById(callId).orElseThrow().call();
    }

    public List<CallDto> list(UUID orgId, int limit) {
        return calls.list(orgId, Math.clamp(limit, 1, 500));
    }

    public CallDetail detail(UUID orgId, UUID callId) {
        CallRow row = calls.find(orgId, callId).orElseThrow(() -> ApiException.notFound("Call"));
        return new CallDetail(row.call(), row.transcript(), row.recordingUrl());
    }

    public List<PhoneNumberDto> numbers(UUID orgId) {
        return calls.numbers(orgId);
    }

    public PhoneNumberDto addNumber(CurrentUser user, PhoneNumberRequest request) {
        UUID id = UUID.randomUUID();
        return tx.execute(s -> {
            if (!calls.insertNumber(id, user.orgId(), request.e164(), request.agentId(), request.label())) {
                throw ApiException.conflict("number_taken", "This phone number is already connected.");
            }
            events.audit(AuditEvent.by(user, "voice.number_added", "phone_number", id, Map.of("e164", request.e164())));
            return calls.number(request.e164()).orElseThrow();
        });
    }

    public void removeNumber(CurrentUser user, UUID id) {
        tx.executeWithoutResult(s -> {
            if (calls.deleteNumber(user.orgId(), id) == 0) {
                throw ApiException.notFound("Phone number");
            }
            events.audit(AuditEvent.by(user, "voice.number_removed", "phone_number", id, Map.of()));
        });
    }

    // ------------------------------------------------------------------ voice worker (internal)

    /** Inbound PSTN call: LiveKit's SIP dispatch rule created the room; map the dialled number to a tenant. */
    public CallRuntime inbound(InboundCallRequest request) {
        var existing = calls.findByRoom(request.room());
        if (existing.isPresent()) {
            return runtime(existing.get());
        }
        PhoneNumberDto number = calls.number(request.toNumber() == null ? "" : request.toNumber())
                .orElseThrow(() -> ApiException.notFound("Phone number"));
        UUID orgId = calls.numberOrg(number.e164()).orElseThrow();
        AgentRuntime agent = number.agentId() != null ? fetchAgent(number.agentId()) : fetchAgentByType(orgId);
        if (!agent.online() || agent.config() == null) {
            throw ApiException.unavailable("agent_offline", "The voice agent is offline.");
        }
        UUID callId = UUID.randomUUID();
        tx.executeWithoutResult(s -> {
            calls.insert(callId, orgId, agent.agentId(), agent.versionId(), "inbound", "in_progress",
                    request.fromNumber(), request.toNumber(), request.room(), null);
            calls.answered(callId);
            callStarted(callId, orgId, "inbound");
        });
        return new CallRuntime(callId, orgId, "inbound", agent);
    }

    public CallRuntime runtimeByRoom(String room) {
        return runtime(calls.findByRoom(room).orElseThrow(() -> ApiException.notFound("Call")));
    }

    public void event(UUID callId, CallEvent event) {
        tx.executeWithoutResult(s -> {
            CallRow row = calls.lock(callId).orElseThrow(() -> ApiException.notFound("Call"));
            UUID orgId = row.call().orgId();
            switch (event.type()) {
                case "answered" -> {
                    calls.answered(callId);
                    callStarted(callId, orgId, row.call().direction());
                }
                case "transcript" -> {
                    Map<String, Object> entry = new LinkedHashMap<>();
                    entry.put("role", event.role() == null ? "unknown" : event.role());
                    entry.put("text", event.text() == null ? "" : event.text());
                    entry.put("at", Instant.now().toString());
                    calls.appendTranscript(callId, entry);
                }
                case "recording" -> calls.setRecording(callId, event.recordingUrl());
                case "transferred" -> finish(row, "transferred", event.disposition() == null ? "transferred" : event.disposition(),
                        event.summary());
                case "ended" -> finish(row, "completed", event.disposition(), event.summary());
                default -> throw ApiException.badRequest("unknown_event", "Unknown call event.");
            }
        });
    }

    /** Knowledge search scoped to the call's tenant and the agent's knowledge bases. */
    public List<Map<String, Object>> search(UUID callId, String query, Integer topK) {
        CallRow row = calls.findById(callId).orElseThrow(() -> ApiException.notFound("Call"));
        AgentRuntime agent = fetchAgent(row.call().agentId());
        var config = agent.config() == null ? null : agent.config().normalized();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("org_id", row.call().orgId());
        body.put("kb_ids", config == null ? List.of() : config.knowledge().kbIds());
        body.put("query", query);
        body.put("top_k", topK == null ? 3 : topK);
        body.put("min_score", config == null ? null : config.knowledge().minScore());
        body.put("source", "voice");
        try {
            List<Map<String, Object>> hits = knowledge.post().uri("/internal/search").body(body).retrieve()
                    .body(new ParameterizedTypeReference<>() {
                    });
            return hits == null ? List.of() : hits;
        } catch (RestClientException e) {
            log.warn("Voice knowledge search failed: {}", e.getMessage());
            return List.of();
        }
    }

    // ------------------------------------------------------------------ LiveKit webhooks

    public void webhook(String body, String authorization) {
        WebhookEvent event = livekit.receive(body, authorization);
        String room = event.hasRoom() ? event.getRoom().getName() : null;
        if (room == null || room.isBlank()) {
            return;
        }
        calls.findByRoom(room).ifPresent(row -> tx.executeWithoutResult(s -> {
            switch (event.getEvent()) {
                case "participant_joined" -> {
                    if (event.hasParticipant() && event.getParticipant().getKind() == ParticipantInfo.Kind.SIP) {
                        calls.answered(row.call().id());
                        callStarted(row.call().id(), row.call().orgId(), row.call().direction());
                    }
                }
                case "room_finished" -> {
                    CallRow locked = calls.lock(row.call().id()).orElseThrow();
                    String status = locked.answeredAt() == null && "outbound".equals(locked.call().direction())
                            ? "no_answer" : "completed";
                    finish(locked, status, null, null);
                }
                default -> {
                }
            }
        }));
    }

    // ------------------------------------------------------------------ helpers

    private void startRoom(UUID callId, String room, UUID orgId, AgentRuntime agent, String direction) {
        try {
            livekit.prepareRoom(room, metadata(callId, orgId, agent, direction));
        } catch (ApiException e) {
            fail(callId, "livekit_unavailable");
            throw e;
        }
    }

    private void finish(CallRow row, String status, String disposition, String summary) {
        UUID callId = row.call().id();
        if (calls.end(callId, status, disposition, summary)) {
            CallDto ended = calls.findById(callId).orElseThrow().call();
            events.publish(Topics.CALLS, EventTypes.CALL_ENDED, ended.orgId(), callId, Map.of(
                    "call_id", callId, "status", status, "direction", ended.direction(),
                    "duration_sec", ended.durationSec()));
            if (ended.durationSec() > 0) {
                events.usage(ended.orgId(), "voice_minutes", Math.ceil(ended.durationSec() / 60.0),
                        Map.of("direction", ended.direction(), "call_id", callId));
            }
        } else if (summary != null || disposition != null) {
            calls.updateSummary(callId, disposition, summary);
        }
    }

    private void fail(UUID callId, String disposition) {
        tx.executeWithoutResult(s -> calls.end(callId, "failed", disposition, null));
    }

    private void callStarted(UUID callId, UUID orgId, String direction) {
        events.publish(Topics.CALLS, EventTypes.CALL_STARTED, orgId, callId,
                Map.of("call_id", callId, "direction", direction));
    }

    private CallRuntime runtime(CallRow row) {
        return new CallRuntime(row.call().id(), row.call().orgId(), row.call().direction(),
                fetchAgent(row.call().agentId()));
    }

    private AgentRuntime voiceAgent(UUID orgId, UUID agentId) {
        AgentRuntime agent = fetchAgent(agentId);
        if (!orgId.equals(agent.orgId()) || !"voice".equals(agent.type())) {
            throw ApiException.notFound("Voice agent");
        }
        if (agent.config() == null) {
            throw ApiException.conflict("not_published", "Publish the voice agent before calling it.");
        }
        return agent;
    }

    private AgentRuntime fetchAgent(UUID agentId) {
        try {
            return agents.get().uri("/internal/agents/{id}/runtime", agentId).retrieve().body(AgentRuntime.class);
        } catch (RestClientException e) {
            throw ApiException.notFound("Agent");
        }
    }

    private AgentRuntime fetchAgentByType(UUID orgId) {
        try {
            return agents.get().uri("/internal/orgs/{org}/agents/voice/runtime", orgId).retrieve().body(AgentRuntime.class);
        } catch (RestClientException e) {
            throw ApiException.notFound("Voice agent");
        }
    }

    private static String metadata(UUID callId, UUID orgId, AgentRuntime agent, String direction) {
        return Json.write(Map.of("call_id", callId, "org_id", orgId, "agent_id", agent.agentId(),
                "agent_version_id", agent.versionId(), "channel", direction));
    }
}

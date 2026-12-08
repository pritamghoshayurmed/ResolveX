package com.resolvex.common.agent;

import com.resolvex.common.json.Json;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/**
 * Agent configuration contract shared by agent-service (stores drafts and immutable published versions),
 * conversation-service (chat runtime) and voice-service (voice runtime). Mirrors {@code AgentConfig} in
 * frontend/src/lib/support-types.ts; unknown fields are rejected so the API and UI cannot drift apart.
 */
public record AgentConfig(Identity identity, Instructions instructions, Model model, Knowledge knowledge,
                          Tools tools, Guardrails guardrails, Chat chat, Voice voice, Escalation escalation) {

    public record Identity(String name) {
    }

    public record Instructions(String systemPrompt, String firstMessage) {
    }

    /**
     * @param provider    {@code anthropic} (Claude API or Amazon Bedrock, chosen by the runtime's deployment) or {@code offline}
     * @param temperature kept for UI compatibility; ignored for models that do not accept sampling parameters
     */
    public record Model(String provider, String modelId, Double temperature, Integer maxTokens) {
    }

    public record Knowledge(List<String> kbIds, Integer topK, Double minScore) {
    }

    public record Tools(List<String> toolIds) {
    }

    public record Guardrails(List<String> blockedTopics, Boolean piiRedaction, Integer maxHandoffs) {
    }

    public record Chat(String welcomeMessage, List<String> suggestedMessages) {
    }

    public record Voice(Stt stt, Tts tts, Recording recording, Transfer transfer) {
        public record Stt(String provider, String model, String language) {
        }

        public record Tts(String provider, String voiceId, Double speed) {
        }

        public record Recording(Boolean enabled) {
        }

        public record Transfer(Boolean enabled, String phoneNumber) {
        }
    }

    public record Escalation(Boolean enabled, Double confidenceThreshold, List<String> keywords) {
    }

    public static final String DEFAULT_MODEL = "claude-opus-5-5";

    private static final JsonMapper STRICT = Json.MAPPER.rebuild()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .build();

    /** Parses untrusted input, rejecting unknown fields. */
    public static AgentConfig parseStrict(Map<String, Object> raw) {
        return STRICT.convertValue(raw, AgentConfig.class);
    }

    public static AgentConfig fromMap(Map<String, Object> raw) {
        return Json.convert(raw, AgentConfig.class).normalized();
    }

    public Map<String, Object> toMap() {
        return Json.toMap(this);
    }

    /** Replaces missing sections with empty ones so runtime code never has to null-check a section. */
    public AgentConfig normalized() {
        Voice v = voice == null ? new Voice(null, null, null, null) : voice;
        return new AgentConfig(
                identity == null ? new Identity(null) : identity,
                instructions == null ? new Instructions(null, null) : instructions,
                model == null ? new Model(null, null, null, null) : model,
                knowledge == null ? new Knowledge(List.of(), null, null)
                        : new Knowledge(orEmpty(knowledge.kbIds()), knowledge.topK(), knowledge.minScore()),
                tools == null ? new Tools(List.of()) : new Tools(orEmpty(tools.toolIds())),
                guardrails == null ? new Guardrails(List.of(), null, null)
                        : new Guardrails(orEmpty(guardrails.blockedTopics()), guardrails.piiRedaction(),
                        guardrails.maxHandoffs()),
                chat == null ? new Chat(null, List.of()) : new Chat(chat.welcomeMessage(), orEmpty(chat.suggestedMessages())),
                new Voice(
                        v.stt() == null ? new Voice.Stt(null, null, null) : v.stt(),
                        v.tts() == null ? new Voice.Tts(null, null, null) : v.tts(),
                        v.recording() == null ? new Voice.Recording(false) : v.recording(),
                        v.transfer() == null ? new Voice.Transfer(false, null) : v.transfer()),
                escalation == null ? new Escalation(true, null, List.of())
                        : new Escalation(escalation.enabled(), escalation.confidenceThreshold(),
                        orEmpty(escalation.keywords())));
    }

    /** Sensible starting configuration for a new agent. */
    public static AgentConfig defaults(String name, String type, String companyName) {
        boolean voiceAgent = "voice".equals(type);
        String company = companyName == null || companyName.isBlank() ? "our company" : companyName;
        return new AgentConfig(
                new Identity(name),
                new Instructions(
                        "You are " + name + ", a customer support specialist for " + company + ". "
                                + "Answer using the knowledge base and tools available to you. Be concise and accurate. "
                                + "If you are not sure, say so and offer to connect the customer with a human.",
                        voiceAgent
                                ? "Hello! Thanks for calling " + company + " support. How can I help you today?"
                                : "Hi there! Welcome to " + company + " support. How can I help you today?"),
                new Model("anthropic", DEFAULT_MODEL, null, voiceAgent ? 1024 : 2048),
                new Knowledge(List.of(), 5, 0.25),
                new Tools(new ArrayList<>(List.of("search_knowledge", "create_ticket", "handoff_to_human"))),
                new Guardrails(List.of(), true, 2),
                new Chat("Hi! How can we help you today?", List.of("Track my order", "Talk to a human")),
                new Voice(
                        new Voice.Stt("deepgram", "nova-3", "en-US"),
                        new Voice.Tts("elevenlabs", null, 1.0),
                        new Voice.Recording(false),
                        new Voice.Transfer(false, null)),
                new Escalation(true, 0.5, List.of("human", "agent", "manager", "complaint", "refund")));
    }

    private static <T> List<T> orEmpty(List<T> list) {
        return list == null ? List.of() : list;
    }
}

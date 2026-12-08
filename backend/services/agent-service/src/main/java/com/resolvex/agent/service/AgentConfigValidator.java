package com.resolvex.agent.service;

import com.resolvex.common.agent.AgentConfig;
import com.resolvex.common.web.ApiException;
import com.resolvex.common.web.ApiException.FieldError;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;

/** Bounds-checks a configuration before it is saved as a draft or published. */
public final class AgentConfigValidator {

    private static final Set<String> PROVIDERS = Set.of("anthropic", "bedrock", "offline");
    private static final Pattern MODEL_ID = Pattern.compile("[A-Za-z0-9._:/-]{1,120}");
    private static final Pattern PHONE = Pattern.compile("\\+?[0-9 ()-]{7,20}");

    private AgentConfigValidator() {
    }

    public static void validate(AgentConfig c) {
        List<FieldError> errors = new ArrayList<>();
        String name = c.identity().name();
        if (name == null || name.isBlank() || name.length() > 80) {
            errors.add(new FieldError("identity.name", "Name is required (max 80 characters)."));
        }
        maxLength(errors, "instructions.system_prompt", c.instructions().systemPrompt(), 20_000);
        maxLength(errors, "instructions.first_message", c.instructions().firstMessage(), 1_000);

        AgentConfig.Model m = c.model();
        if (m.provider() != null && !PROVIDERS.contains(m.provider())) {
            errors.add(new FieldError("model.provider", "Provider must be one of " + PROVIDERS + "."));
        }
        if (m.modelId() != null && !MODEL_ID.matcher(m.modelId()).matches()) {
            errors.add(new FieldError("model.model_id", "Invalid model id."));
        }
        range(errors, "model.temperature", m.temperature(), 0, 1);
        range(errors, "model.max_tokens", m.maxTokens() == null ? null : m.maxTokens().doubleValue(), 64, 16_000);

        AgentConfig.Knowledge k = c.knowledge();
        if (k.kbIds().size() > 20) {
            errors.add(new FieldError("knowledge.kb_ids", "At most 20 knowledge bases."));
        }
        for (String id : k.kbIds()) {
            try {
                UUID.fromString(id);
            } catch (IllegalArgumentException e) {
                errors.add(new FieldError("knowledge.kb_ids", "Invalid knowledge base id: " + id));
            }
        }
        range(errors, "knowledge.top_k", k.topK() == null ? null : k.topK().doubleValue(), 1, 20);
        range(errors, "knowledge.min_score", k.minScore(), 0, 1);

        for (String tool : c.tools().toolIds()) {
            if (!ToolCatalog.IDS.contains(tool)) {
                errors.add(new FieldError("tools.tool_ids", "Unknown tool: " + tool));
            }
        }

        listBounds(errors, "guardrails.blocked_topics", c.guardrails().blockedTopics(), 50, 100);
        range(errors, "guardrails.max_handoffs",
                c.guardrails().maxHandoffs() == null ? null : c.guardrails().maxHandoffs().doubleValue(), 0, 10);

        maxLength(errors, "chat.welcome_message", c.chat().welcomeMessage(), 1_000);
        listBounds(errors, "chat.suggested_messages", c.chat().suggestedMessages(), 6, 120);

        range(errors, "voice.tts.speed", c.voice().tts().speed(), 0.5, 2.0);
        AgentConfig.Voice.Transfer transfer = c.voice().transfer();
        if (Boolean.TRUE.equals(transfer.enabled())
                && (transfer.phoneNumber() == null || !PHONE.matcher(transfer.phoneNumber()).matches())) {
            errors.add(new FieldError("voice.transfer.phone_number", "A valid transfer phone number is required."));
        }

        listBounds(errors, "escalation.keywords", c.escalation().keywords(), 50, 60);
        range(errors, "escalation.confidence_threshold", c.escalation().confidenceThreshold(), 0, 1);

        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_CONTENT, "validation_error",
                    "The agent configuration is invalid.", errors);
        }
    }

    private static void maxLength(List<FieldError> errors, String field, String value, int max) {
        if (value != null && value.length() > max) {
            errors.add(new FieldError(field, "Must be at most " + max + " characters."));
        }
    }

    private static void range(List<FieldError> errors, String field, Double value, double min, double max) {
        if (value != null && (value < min || value > max)) {
            errors.add(new FieldError(field, "Must be between " + min + " and " + max + "."));
        }
    }

    private static void listBounds(List<FieldError> errors, String field, List<String> values, int maxItems,
                                   int maxLength) {
        if (values.size() > maxItems) {
            errors.add(new FieldError(field, "At most " + maxItems + " items."));
        }
        if (values.stream().anyMatch(v -> v == null || v.length() > maxLength)) {
            errors.add(new FieldError(field, "Each item must be at most " + maxLength + " characters."));
        }
    }
}

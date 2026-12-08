package com.resolvex.conversation.llm;

import com.resolvex.conversation.runtime.KnowledgeClient;
import java.util.List;
import java.util.Map;

/** A chat model that can call tools. Implementations own the tool loop. */
public interface LlmClient {

    /** One prior turn of the conversation, already mapped to model roles. */
    record Turn(String role, String content) {
    }

    /**
     * Tool exposed to the model. Every property is required so the schema works with strict tool use.
     *
     * @param properties JSON-schema property definitions
     */
    record ToolSpec(String name, String description, Map<String, Object> properties) {
    }

    record ToolResult(String content, boolean error) {
    }

    @FunctionalInterface
    interface ToolExecutor {
        ToolResult execute(String name, Map<String, Object> input);
    }

    /**
     * @param systemPrompt stable per agent version (cacheable)
     * @param knowledge    retrieved passages for this turn, sent with the latest user message
     */
    record ChatRequest(String model, String systemPrompt, List<Turn> history, String userMessage,
                       List<KnowledgeClient.Hit> knowledge, List<ToolSpec> tools, int maxTokens) {
    }

    record ChatResult(String text, String model, long inputTokens, long outputTokens,
                      List<Map<String, Object>> toolCalls, boolean refused) {
    }

    ChatResult chat(ChatRequest request, ToolExecutor tools);

    /** Provider label stored with messages and usage. */
    String provider();
}

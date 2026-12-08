package com.resolvex.conversation.llm;

import com.anthropic.client.AnthropicClient;
import com.anthropic.core.JsonValue;
import com.anthropic.models.messages.CacheControlEphemeral;
import com.anthropic.models.messages.ContentBlockParam;
import com.anthropic.models.messages.Message;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.MessageParam;
import com.anthropic.models.messages.OutputConfig;
import com.anthropic.models.messages.StopReason;
import com.anthropic.models.messages.TextBlock;
import com.anthropic.models.messages.TextBlockParam;
import com.anthropic.models.messages.Tool;
import com.anthropic.models.messages.ToolResultBlockParam;
import com.anthropic.models.messages.ToolUseBlock;
import com.resolvex.conversation.runtime.KnowledgeFormat;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Claude through the official Anthropic Java SDK, on either the Claude API or Amazon Bedrock (Mantle
 * backend) - the request shape is the same. Implements a manual tool loop:
 * <ul>
 *   <li>the system prompt is a stable, cache-controlled prefix; per-turn knowledge rides on the user turn;</li>
 *   <li>assistant turns are appended whole (thinking blocks included) so the next request stays valid;</li>
 *   <li>all tool results for a turn go back in a single user message;</li>
 *   <li>sampling parameters are never sent (current models reject them) - depth is controlled by effort.</li>
 * </ul>
 */
public class AnthropicLlmClient implements LlmClient {

    private static final String FALLBACK_BETA = "server-side-fallback-2026-07-01";

    private final AnthropicClient client;
    private final String provider;
    private final OutputConfig.Effort effort;
    private final int maxToolIterations;
    private final boolean refusalFallbacks;

    public AnthropicLlmClient(AnthropicClient client, String provider, String effort, int maxToolIterations,
                              boolean refusalFallbacks) {
        this.client = client;
        this.provider = provider;
        this.effort = OutputConfig.Effort.of(effort);
        this.maxToolIterations = maxToolIterations;
        this.refusalFallbacks = refusalFallbacks;
    }

    @Override
    public String provider() {
        return provider;
    }

    @Override
    public ChatResult chat(ChatRequest request, ToolExecutor tools) {
        MessageCreateParams.Builder builder = MessageCreateParams.builder()
                .model(modelId(request.model()))
                .maxTokens(request.maxTokens())
                .systemOfTextBlockParams(List.of(TextBlockParam.builder()
                        .text(request.systemPrompt())
                        .cacheControl(CacheControlEphemeral.builder().build())
                        .build()))
                .outputConfig(OutputConfig.builder().effort(effort).build());
        if (refusalFallbacks) {
            // Server-side fallback when a safety classifier declines (Claude API only, not Bedrock).
            builder.putAdditionalHeader("anthropic-beta", FALLBACK_BETA)
                    .putAdditionalBodyProperty("fallbacks", JsonValue.from("default"));
        }
        for (LlmClient.ToolSpec spec : request.tools()) {
            builder.addTool(toTool(spec));
        }
        for (Turn turn : request.history()) {
            builder.addMessage("assistant".equals(turn.role())
                    ? MessageParam.ofAssistant(turn.content())
                    : MessageParam.ofUser(turn.content()));
        }
        List<ContentBlockParam> latest = new ArrayList<>();
        if (!request.knowledge().isEmpty()) {
            latest.add(ContentBlockParam.ofText(KnowledgeFormat.block(request.knowledge())));
        }
        latest.add(ContentBlockParam.ofText(request.userMessage()));
        builder.addMessage(MessageParam.ofUserOfContentBlockParams(latest));

        MessageCreateParams params = builder.build();
        long inputTokens = 0;
        long outputTokens = 0;
        String model = request.model();
        List<Map<String, Object>> toolCalls = new ArrayList<>();
        String lastText = "";

        for (int iteration = 0; iteration <= maxToolIterations; iteration++) {
            Message response = client.messages().create(params);
            inputTokens += response.usage().inputTokens();
            outputTokens += response.usage().outputTokens();
            model = response.model().asString();
            String text = response.content().stream()
                    .flatMap(block -> block.text().stream())
                    .map(TextBlock::text)
                    .collect(Collectors.joining("\n"))
                    .trim();
            if (!text.isEmpty()) {
                lastText = text;
            }
            StopReason stop = response.stopReason().orElse(StopReason.END_TURN);
            if (StopReason.REFUSAL.equals(stop)) {
                return new ChatResult(lastText, model, inputTokens, outputTokens, toolCalls, true);
            }
            if (StopReason.PAUSE_TURN.equals(stop)) {
                params = params.toBuilder().addMessage(response).build();
                continue;
            }
            List<ToolUseBlock> uses = response.content().stream()
                    .flatMap(block -> block.toolUse().stream())
                    .toList();
            if (!StopReason.TOOL_USE.equals(stop) || uses.isEmpty() || iteration == maxToolIterations) {
                return new ChatResult(lastText, model, inputTokens, outputTokens, toolCalls, false);
            }
            List<ContentBlockParam> results = new ArrayList<>();
            for (ToolUseBlock use : uses) {
                Map<String, Object> input = toMap(use._input());
                ToolResult result;
                try {
                    result = tools.execute(use.name(), input);
                } catch (RuntimeException e) {
                    result = new ToolResult("Tool failed: " + e.getMessage(), true);
                }
                Map<String, Object> call = new LinkedHashMap<>();
                call.put("name", use.name());
                call.put("input", input);
                call.put("error", result.error());
                toolCalls.add(call);
                results.add(ContentBlockParam.ofToolResult(ToolResultBlockParam.builder()
                        .toolUseId(use.id())
                        .content(result.content())
                        .isError(result.error())
                        .build()));
            }
            params = params.toBuilder()
                    .addMessage(response)
                    .addMessage(MessageParam.ofUserOfContentBlockParams(results))
                    .build();
        }
        return new ChatResult(lastText, model, inputTokens, outputTokens, toolCalls, false);
    }

    private String modelId(String model) {
        if ("bedrock".equals(provider) && !model.startsWith("anthropic.") && !model.contains(":")) {
            return "anthropic." + model;
        }
        return model;
    }

    private static Tool toTool(LlmClient.ToolSpec spec) {
        Tool.InputSchema.Properties.Builder props = Tool.InputSchema.Properties.builder();
        spec.properties().forEach((name, schema) -> props.putAdditionalProperty(name, JsonValue.from(schema)));
        return Tool.builder()
                .name(spec.name())
                .description(spec.description())
                .inputSchema(Tool.InputSchema.builder()
                        .properties(props.build())
                        .required(List.copyOf(spec.properties().keySet()))
                        .putAdditionalProperty("additionalProperties", JsonValue.from(false))
                        .build())
                .strict(true)
                .build();
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> toMap(JsonValue value) {
        try {
            Map<String, Object> map = value.convert(Map.class);
            return map == null ? Map.of() : map;
        } catch (RuntimeException e) {
            return Map.of();
        }
    }
}

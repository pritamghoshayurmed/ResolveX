package com.resolvex.conversation.llm;

import com.resolvex.conversation.runtime.Guardrails;
import com.resolvex.conversation.runtime.KnowledgeClient;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Credential-free stand-in for local development and demos: answers with the best knowledge-base passage,
 * and uses the same tools as the real runtime for human handoff. No generation, no model calls.
 */
public class OfflineLlmClient implements LlmClient {

    private static final int MAX_ANSWER_CHARS = 700;

    @Override
    public String provider() {
        return "offline";
    }

    @Override
    public ChatResult chat(ChatRequest request, ToolExecutor tools) {
        List<Map<String, Object>> calls = new ArrayList<>();
        boolean canHandoff = request.tools().stream().anyMatch(t -> t.name().equals("handoff_to_human"));
        if (canHandoff && Guardrails.asksForHuman(request.userMessage())) {
            tools.execute("handoff_to_human", Map.of("reason", "customer_request",
                    "summary", "Customer asked for a human: " + request.userMessage()));
            calls.add(Map.of("name", "handoff_to_human"));
            return result("I'm connecting you with a member of our team now - they'll reply here shortly.", calls);
        }
        if (!request.knowledge().isEmpty()) {
            KnowledgeClient.Hit best = request.knowledge().getFirst();
            String passage = best.text().strip();
            if (passage.length() > MAX_ANSWER_CHARS) {
                int cut = passage.lastIndexOf(". ", MAX_ANSWER_CHARS);
                passage = passage.substring(0, cut > 200 ? cut + 1 : MAX_ANSWER_CHARS) + " …";
            }
            String source = best.title() == null ? "our help center" : "\"" + best.title() + "\"";
            return result("Here's what I found in " + source + ":\n\n" + passage + "\n\nDid that answer your question?",
                    calls);
        }
        return result("I couldn't find that in our knowledge base. Would you like me to connect you with a member of our team?",
                calls);
    }

    private static ChatResult result(String text, List<Map<String, Object>> calls) {
        return new ChatResult(text, "offline", 0, 0, calls, false);
    }
}

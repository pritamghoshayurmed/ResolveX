package com.resolvex.agent.service;

import com.resolvex.agent.api.Dtos.ToolDto;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Tools an agent can be given. Built-ins are executed by the chat runtime; integration tools are accepted
 * in configuration but only become callable once the matching integration is connected.
 */
public final class ToolCatalog {

    public static final List<ToolDto> TOOLS = List.of(
            new ToolDto("search_knowledge", "Search knowledge base",
                    "Look up answers in the knowledge bases bound to the agent.", "built_in", true),
            new ToolDto("create_ticket", "Create ticket",
                    "Open a support ticket for follow-up by the team.", "built_in", true),
            new ToolDto("handoff_to_human", "Hand off to human",
                    "Escalate the conversation to the human inbox.", "built_in", true),
            new ToolDto("order_lookup", "Order lookup", "Look up order status in the commerce system.",
                    "integration", false),
            new ToolDto("warranty_check", "Warranty check", "Check product warranty coverage.", "integration", false),
            new ToolDto("process_refund", "Process refund", "Start a refund in the billing system.",
                    "integration", false),
            new ToolDto("crm_sync", "CRM sync", "Create or update the contact in the CRM.", "integration", false),
            new ToolDto("schedule_callback", "Schedule callback", "Book a callback from the support team.",
                    "integration", false));

    public static final Set<String> IDS = TOOLS.stream().map(ToolDto::id).collect(Collectors.toUnmodifiableSet());

    private ToolCatalog() {
    }
}

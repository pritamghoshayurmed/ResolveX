package com.resolvex.agent.web;

import com.resolvex.agent.service.AgentService;
import com.resolvex.common.agent.RuntimeContracts.AgentRuntime;
import com.resolvex.common.agent.RuntimeContracts.WidgetRuntime;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** Service-to-service API used by the chat and voice runtimes (internal token required). */
@RestController
public class InternalAgentController {

    private final AgentService service;

    public InternalAgentController(AgentService service) {
        this.service = service;
    }

    @GetMapping("/internal/agents/{agentId}/runtime")
    public AgentRuntime runtime(@PathVariable UUID agentId) {
        return service.runtime(agentId);
    }

    @GetMapping("/internal/orgs/{orgId}/agents/{type}/runtime")
    public AgentRuntime runtimeByType(@PathVariable UUID orgId, @PathVariable String type) {
        return service.runtimeByType(orgId, type);
    }

    @GetMapping("/internal/widgets/by-key/{publicKey}")
    public WidgetRuntime widget(@PathVariable String publicKey) {
        return service.widgetRuntime(publicKey);
    }
}

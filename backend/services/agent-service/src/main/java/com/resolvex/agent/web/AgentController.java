package com.resolvex.agent.web;

import com.resolvex.agent.api.Dtos.AgentDto;
import com.resolvex.agent.api.Dtos.AgentVersionDto;
import com.resolvex.agent.api.Dtos.CreateAgentRequest;
import com.resolvex.agent.api.Dtos.CreateWidgetRequest;
import com.resolvex.agent.api.Dtos.PublishRequest;
import com.resolvex.agent.api.Dtos.ToggleRequest;
import com.resolvex.agent.api.Dtos.ToolDto;
import com.resolvex.agent.api.Dtos.UpdateWidgetRequest;
import com.resolvex.agent.api.Dtos.WidgetDto;
import com.resolvex.agent.service.AgentService;
import com.resolvex.agent.service.ToolCatalog;
import com.resolvex.common.security.CurrentUser;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AgentController {

    private final AgentService service;

    public AgentController(AgentService service) {
        this.service = service;
    }

    @GetMapping("/v1/agents")
    @PreAuthorize("@perm.has('agents:read')")
    public List<AgentDto> list() {
        return service.list(CurrentUser.get().orgId());
    }

    @PostMapping("/v1/agents")
    @PreAuthorize("@perm.has('agents:manage')")
    @ResponseStatus(HttpStatus.CREATED)
    public AgentDto create(@Valid @RequestBody CreateAgentRequest request) {
        return service.create(CurrentUser.get(), request.type(), request.name());
    }

    @GetMapping("/v1/agents/{agentId}")
    @PreAuthorize("@perm.has('agents:read')")
    public AgentDto get(@PathVariable UUID agentId) {
        return service.get(CurrentUser.get().orgId(), agentId);
    }

    @PatchMapping("/v1/agents/{agentId}/config")
    @PreAuthorize("@perm.has('agents:manage')")
    public AgentDto updateConfig(@PathVariable UUID agentId, @RequestBody Map<String, Object> config) {
        return service.updateDraft(CurrentUser.get(), agentId, config);
    }

    @PostMapping("/v1/agents/{agentId}/publish")
    @PreAuthorize("@perm.has('agents:manage')")
    public AgentVersionDto publish(@PathVariable UUID agentId,
                                   @Valid @RequestBody(required = false) PublishRequest request) {
        return service.publish(CurrentUser.get(), agentId, request == null ? null : request.changelog());
    }

    @PostMapping("/v1/agents/{agentId}/rollback/{version}")
    @PreAuthorize("@perm.has('agents:manage')")
    public AgentDto rollback(@PathVariable UUID agentId, @PathVariable int version) {
        return service.rollback(CurrentUser.get(), agentId, version);
    }

    @PostMapping("/v1/agents/{agentId}/toggle")
    @PreAuthorize("@perm.has('agents:manage')")
    public AgentDto toggle(@PathVariable UUID agentId, @Valid @RequestBody ToggleRequest request) {
        return service.toggle(CurrentUser.get(), agentId, request.online());
    }

    @GetMapping("/v1/agents/{agentId}/versions")
    @PreAuthorize("@perm.has('agents:read')")
    public List<AgentVersionDto> versions(@PathVariable UUID agentId) {
        return service.versions(CurrentUser.get().orgId(), agentId);
    }

    @GetMapping("/v1/tools")
    @PreAuthorize("@perm.has('agents:read')")
    public List<ToolDto> tools() {
        return ToolCatalog.TOOLS;
    }

    @GetMapping("/v1/widgets")
    @PreAuthorize("@perm.has('agents:read')")
    public List<WidgetDto> widgets() {
        return service.listWidgets(CurrentUser.get().orgId());
    }

    @PostMapping("/v1/widgets")
    @PreAuthorize("@perm.has('agents:manage')")
    @ResponseStatus(HttpStatus.CREATED)
    public WidgetDto createWidget(@Valid @RequestBody CreateWidgetRequest request) {
        return service.createWidget(CurrentUser.get(), request);
    }

    @PatchMapping("/v1/widgets/{widgetId}")
    @PreAuthorize("@perm.has('agents:manage')")
    public WidgetDto updateWidget(@PathVariable UUID widgetId, @Valid @RequestBody UpdateWidgetRequest request) {
        return service.updateWidget(CurrentUser.get(), widgetId, request);
    }

    @PostMapping("/v1/widgets/{widgetId}/rotate-key")
    @PreAuthorize("@perm.has('agents:manage')")
    public WidgetDto rotateKey(@PathVariable UUID widgetId) {
        return service.rotateKey(CurrentUser.get(), widgetId);
    }
}

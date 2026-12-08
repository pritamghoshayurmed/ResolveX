package com.resolvex.agent.service;

import com.resolvex.agent.api.Dtos.AgentDto;
import com.resolvex.agent.api.Dtos.AgentVersionDto;
import com.resolvex.agent.api.Dtos.CreateWidgetRequest;
import com.resolvex.agent.api.Dtos.UpdateWidgetRequest;
import com.resolvex.agent.api.Dtos.WidgetDto;
import com.resolvex.agent.store.AgentStore;
import com.resolvex.agent.store.WidgetStore;
import com.resolvex.common.agent.AgentConfig;
import com.resolvex.common.agent.RuntimeContracts.AgentRuntime;
import com.resolvex.common.agent.RuntimeContracts.WidgetRuntime;
import com.resolvex.common.events.AuditEvent;
import com.resolvex.common.events.EventPublisher;
import com.resolvex.common.events.EventTypes;
import com.resolvex.common.events.Topics;
import com.resolvex.common.security.CurrentUser;
import com.resolvex.common.security.Tokens;
import com.resolvex.common.web.ApiException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Agent lifecycle: edit a draft, publish it into an immutable version, roll back to an earlier version,
 * toggle live traffic. Runtimes only ever see the published version.
 */
@Service
public class AgentService {

    private final AgentStore agents;
    private final WidgetStore widgets;
    private final EventPublisher events;

    public AgentService(AgentStore agents, WidgetStore widgets, EventPublisher events) {
        this.agents = agents;
        this.widgets = widgets;
        this.events = events;
    }

    // ------------------------------------------------------------------ agents

    @Transactional(readOnly = true)
    public List<AgentDto> list(UUID orgId) {
        return agents.list(orgId);
    }

    @Transactional(readOnly = true)
    public AgentDto get(UUID orgId, UUID agentId) {
        return agents.find(orgId, agentId).orElseThrow(() -> ApiException.notFound("Agent"));
    }

    @Transactional
    public AgentDto create(CurrentUser user, String type, String name) {
        UUID id = UUID.randomUUID();
        if (!agents.insert(id, user.orgId(), type, name.trim(), AgentConfig.defaults(name.trim(), type, null))) {
            throw ApiException.conflict("agent_exists",
                    "Your workspace already has a " + type + " agent. Each workspace has one chat and one voice agent.");
        }
        events.publish(Topics.AGENTS, EventTypes.AGENT_CREATED, user.orgId(), id,
                Map.of("agent_id", id, "org_id", user.orgId(), "type", type));
        events.audit(AuditEvent.by(user, "agent.created", "agent", id, Map.of("type", type, "name", name)));
        return get(user.orgId(), id);
    }

    /** Idempotent provisioning used when an organization is created. */
    @Transactional
    public void provisionDefaults(UUID orgId, String companyName) {
        for (String type : List.of("chat", "voice")) {
            String name = "chat".equals(type) ? "Support Assistant" : "Voice Assistant";
            UUID id = UUID.randomUUID();
            if (agents.insert(id, orgId, type, name, AgentConfig.defaults(name, type, companyName))) {
                events.publish(Topics.AGENTS, EventTypes.AGENT_CREATED, orgId, id,
                        Map.of("agent_id", id, "org_id", orgId, "type", type));
            }
        }
    }

    @Transactional
    public AgentDto updateDraft(CurrentUser user, UUID agentId, Map<String, Object> rawConfig) {
        AgentDto agent = agents.findForUpdate(user.orgId(), agentId).orElseThrow(() -> ApiException.notFound("Agent"));
        AgentConfig config;
        try {
            config = AgentConfig.parseStrict(rawConfig).normalized();
        } catch (IllegalArgumentException | tools.jackson.core.JacksonException e) {
            throw ApiException.badRequest("invalid_config", "Agent configuration is malformed: " + rootMessage(e));
        }
        AgentConfigValidator.validate(config);
        agents.updateDraft(agentId, config.identity().name().trim(), config);
        events.audit(AuditEvent.by(user, "agent.draft_updated", "agent", agentId, Map.of("name", agent.name())));
        return get(user.orgId(), agentId);
    }

    @Transactional
    public AgentVersionDto publish(CurrentUser user, UUID agentId, String changelog) {
        AgentDto agent = agents.findForUpdate(user.orgId(), agentId).orElseThrow(() -> ApiException.notFound("Agent"));
        AgentConfigValidator.validate(agent.draftConfig());
        int version = agents.nextVersion(agentId);
        UUID versionId = UUID.randomUUID();
        agents.insertVersion(versionId, agentId, user.orgId(), version, agent.draftConfig(), changelog, user.userId());
        // First publish takes a draft agent live; later publishes keep a paused agent paused.
        String status = "draft".equals(agent.status()) ? "active" : agent.status();
        agents.setPublished(agentId, versionId, version, status);
        publishedEvent(user.orgId(), agent, versionId, version, status);
        events.audit(AuditEvent.by(user, "agent.published", "agent", agentId,
                Map.of("version", version, "agent_name", agent.name())));
        return agents.versionById(versionId).orElseThrow();
    }

    @Transactional
    public AgentDto rollback(CurrentUser user, UUID agentId, int version) {
        AgentDto agent = agents.findForUpdate(user.orgId(), agentId).orElseThrow(() -> ApiException.notFound("Agent"));
        AgentVersionDto target = agents.version(agentId, version).orElseThrow(() -> ApiException.notFound("Version"));
        agents.updateDraft(agentId, target.config().identity().name(), target.config());
        String status = "draft".equals(agent.status()) ? "active" : agent.status();
        agents.setPublished(agentId, target.id(), target.version(), status);
        publishedEvent(user.orgId(), agent, target.id(), target.version(), status);
        events.audit(AuditEvent.by(user, "agent.rolled_back", "agent", agentId, Map.of("version", version)));
        return get(user.orgId(), agentId);
    }

    @Transactional
    public AgentDto toggle(CurrentUser user, UUID agentId, boolean online) {
        AgentDto agent = agents.findForUpdate(user.orgId(), agentId).orElseThrow(() -> ApiException.notFound("Agent"));
        if (online && agent.publishedVersionId() == null) {
            throw ApiException.conflict("not_published", "Publish the agent before taking it online.");
        }
        String status = online ? "active" : "paused";
        if (!status.equals(agent.status())) {
            agents.setStatus(agentId, status);
            events.publish(Topics.AGENTS, EventTypes.AGENT_STATUS_CHANGED, user.orgId(), agentId,
                    Map.of("agent_id", agentId, "org_id", user.orgId(), "status", status));
            events.audit(AuditEvent.by(user, online ? "agent.activated" : "agent.paused", "agent", agentId, Map.of()));
        }
        return get(user.orgId(), agentId);
    }

    @Transactional(readOnly = true)
    public List<AgentVersionDto> versions(UUID orgId, UUID agentId) {
        get(orgId, agentId);
        return agents.versions(agentId);
    }

    private void publishedEvent(UUID orgId, AgentDto agent, UUID versionId, int version, String status) {
        events.publish(Topics.AGENTS, EventTypes.AGENT_PUBLISHED, orgId, agent.id(), Map.of(
                "agent_id", agent.id(), "org_id", orgId, "type", agent.type(),
                "version_id", versionId, "version", version, "status", status));
    }

    // ------------------------------------------------------------------ widgets

    @Transactional(readOnly = true)
    public List<WidgetDto> listWidgets(UUID orgId) {
        return widgets.list(orgId);
    }

    @Transactional
    public WidgetDto createWidget(CurrentUser user, CreateWidgetRequest request) {
        AgentDto agent = agents.find(user.orgId(), request.agentId())
                .orElseThrow(() -> ApiException.validation("agent_id", "Unknown agent."));
        if (!"chat".equals(agent.type())) {
            throw ApiException.validation("agent_id", "Widgets can only front a chat agent.");
        }
        UUID id = UUID.randomUUID();
        Map<String, Object> appearance = new LinkedHashMap<>(Map.of("primary_color", "#2563eb",
                "position", "bottom-right"));
        if (request.appearance() != null) {
            appearance.putAll(request.appearance());
        }
        List<String> origins = request.allowedOrigins() == null ? List.of() : normalizeOrigins(request.allowedOrigins());
        widgets.insert(id, user.orgId(), agent.id(), request.name() == null ? "Support Widget" : request.name().trim(),
                newPublicKey(), origins, appearance,
                request.greeting() == null ? "Hi! How can we help you today?" : request.greeting());
        widgetChanged(user.orgId(), id, null);
        events.audit(AuditEvent.by(user, "widget.created", "widget", id, Map.of("agent_id", agent.id())));
        return widgets.find(user.orgId(), id).orElseThrow();
    }

    @Transactional
    public WidgetDto updateWidget(CurrentUser user, UUID widgetId, UpdateWidgetRequest request) {
        WidgetDto widget = widgets.find(user.orgId(), widgetId).orElseThrow(() -> ApiException.notFound("Widget"));
        widgets.update(widgetId, request.name(), request.status(),
                request.allowedOrigins() == null ? null : normalizeOrigins(request.allowedOrigins()),
                request.greeting(), request.appearance());
        widgetChanged(user.orgId(), widgetId, widget.publicKey());
        events.audit(AuditEvent.by(user, "widget.updated", "widget", widgetId, Map.of()));
        return widgets.find(user.orgId(), widgetId).orElseThrow();
    }

    /** Rotating the key invalidates the old key immediately; existing widget sessions are rejected by origin key check. */
    @Transactional
    public WidgetDto rotateKey(CurrentUser user, UUID widgetId) {
        WidgetDto widget = widgets.find(user.orgId(), widgetId).orElseThrow(() -> ApiException.notFound("Widget"));
        widgets.rotateKey(widgetId, newPublicKey());
        widgetChanged(user.orgId(), widgetId, widget.publicKey());
        events.audit(AuditEvent.by(user, "widget.key_rotated", "widget", widgetId, Map.of()));
        return widgets.find(user.orgId(), widgetId).orElseThrow();
    }

    private void widgetChanged(UUID orgId, UUID widgetId, String previousKey) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("widget_id", widgetId);
        payload.put("org_id", orgId);
        payload.put("previous_public_key", previousKey);
        events.publish(Topics.AGENTS, EventTypes.WIDGET_CHANGED, orgId, widgetId, payload);
    }

    // ------------------------------------------------------------------ runtime (internal API)

    @Transactional(readOnly = true)
    public AgentRuntime runtime(UUID agentId) {
        AgentDto agent = agents.findById(agentId).orElseThrow(() -> ApiException.notFound("Agent"));
        return toRuntime(agent);
    }

    @Transactional(readOnly = true)
    public AgentRuntime runtimeByType(UUID orgId, String type) {
        return toRuntime(agents.findByType(orgId, type).orElseThrow(() -> ApiException.notFound("Agent")));
    }

    @Transactional(readOnly = true)
    public WidgetRuntime widgetRuntime(String publicKey) {
        WidgetDto widget = widgets.findByPublicKey(publicKey).orElseThrow(() -> ApiException.notFound("Widget"));
        AgentDto agent = agents.findById(widget.agentId()).orElseThrow(() -> ApiException.notFound("Agent"));
        return new WidgetRuntime(widget.id(), widget.orgId(), widget.agentId(), widget.name(), widget.publicKey(),
                widget.status(), widget.allowedOrigins(), widget.appearance(), widget.greeting(), toRuntime(agent));
    }

    private AgentRuntime toRuntime(AgentDto agent) {
        AgentConfig config = null;
        if (agent.publishedVersionId() != null) {
            config = agents.versionById(agent.publishedVersionId()).map(AgentVersionDto::config).orElse(null);
        }
        boolean online = "active".equals(agent.status()) && config != null;
        return new AgentRuntime(agent.id(), agent.orgId(), agent.type(), agent.name(), agent.status(), online,
                agent.publishedVersionId(), agent.publishedVersion(), config);
    }

    private static String newPublicKey() {
        return "pk_live_" + Tokens.random(18).replace('-', 'x').replace('_', 'y');
    }

    private static List<String> normalizeOrigins(List<String> origins) {
        return origins.stream()
                .map(String::trim)
                .filter(o -> !o.isEmpty())
                .map(o -> o.replaceAll("/+$", "").toLowerCase(java.util.Locale.ROOT))
                .peek(o -> {
                    if (!o.equals("*") && !o.matches("https?://[a-z0-9.*-]+(:[0-9]{1,5})?")) {
                        throw ApiException.validation("allowed_origins",
                                "Origins must look like https://example.com (or * for any).");
                    }
                })
                .distinct()
                .toList();
    }

    private static String rootMessage(Throwable e) {
        Throwable t = e;
        while (t.getCause() != null) {
            t = t.getCause();
        }
        String message = t.getMessage() == null ? "" : t.getMessage();
        return message.length() > 200 ? message.substring(0, 200) : message;
    }
}

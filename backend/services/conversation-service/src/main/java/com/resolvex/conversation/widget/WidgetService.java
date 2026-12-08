package com.resolvex.conversation.widget;

import com.resolvex.common.agent.AgentConfig;
import com.resolvex.common.agent.RuntimeContracts.WidgetRuntime;
import com.resolvex.common.security.Tokens;
import com.resolvex.common.web.ApiException;
import com.resolvex.conversation.ConversationProperties;
import com.resolvex.conversation.api.Dtos.MessageDto;
import com.resolvex.conversation.api.Dtos.WidgetConfig;
import com.resolvex.conversation.api.Dtos.WidgetSession;
import com.resolvex.conversation.api.Dtos.WidgetSessionRequest;
import com.resolvex.conversation.runtime.AgentDirectory;
import com.resolvex.conversation.runtime.ConversationEvents;
import com.resolvex.conversation.store.ConversationStore;
import com.resolvex.conversation.store.ConversationStore.NewMessage;
import com.resolvex.conversation.widget.WidgetTokens.WidgetClaims;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WidgetService {

    private final AgentDirectory directory;
    private final ConversationStore store;
    private final ConversationEvents events;
    private final WidgetTokens tokens;
    private final ConversationProperties props;

    public WidgetService(AgentDirectory directory, ConversationStore store, ConversationEvents events,
                         WidgetTokens tokens, ConversationProperties props) {
        this.directory = directory;
        this.store = store;
        this.events = events;
        this.tokens = tokens;
        this.props = props;
    }

    public WidgetConfig config(String publicKey, String origin) {
        WidgetRuntime widget = activeWidget(publicKey);
        checkOrigin(widget, origin);
        return toConfig(widget);
    }

    @Transactional
    public WidgetSession startSession(WidgetSessionRequest request, String origin) {
        WidgetRuntime widget = activeWidget(request.publicKey());
        checkOrigin(widget, origin);
        if (!widget.agent().online() || widget.agent().config() == null) {
            throw ApiException.unavailable("agent_offline", "Support chat is currently offline.");
        }
        AgentConfig config = widget.agent().config().normalized();
        String visitorId = request.visitorId() == null || request.visitorId().isBlank()
                ? "v_" + Tokens.random(12) : request.visitorId().trim();
        Map<String, Object> visitor = request.visitor() == null ? Map.of() : request.visitor();
        Map<String, Object> attributes = new LinkedHashMap<>(visitor);
        if (request.pageUrl() != null) {
            attributes.put("last_page_url", request.pageUrl());
        }
        UUID contactId = store.upsertContact(widget.orgId(), visitorId, stringOrNull(visitor.get("name")),
                stringOrNull(visitor.get("email")), attributes);

        UUID conversationId = store.resumable(widget.orgId(), widget.widgetId(), contactId).orElse(null);
        if (conversationId == null) {
            conversationId = UUID.randomUUID();
            store.insertConversation(conversationId, widget.orgId(), widget.agentId(), widget.widgetId(), contactId, "web");
            events.started(widget.orgId(), conversationId, widget.agentId(), "web");
            String greeting = firstNonBlank(config.instructions().firstMessage(), config.chat().welcomeMessage(),
                    widget.greeting());
            if (greeting != null) {
                MessageDto message = store.insertMessage(
                        NewMessage.simple(widget.orgId(), conversationId, "assistant", greeting));
                store.touch(conversationId, null);
                events.messageCreated(widget.orgId(), conversationId, "web", message);
            }
        }
        WidgetTokens.Issued issued = tokens.issue(new WidgetClaims(widget.orgId(), widget.widgetId(), widget.agentId(),
                conversationId, contactId, widget.publicKey()));
        return new WidgetSession(issued.token(), issued.expiresAt(), conversationId, widget.widgetId(), toConfig(widget));
    }

    /**
     * Verifies a session token and re-checks it against the live widget: a disabled widget, a rotated key or
     * a widget moved to another organization all invalidate existing sessions.
     */
    public WidgetClaims authorize(String token, String origin) {
        WidgetClaims claims = tokens.verify(token);
        WidgetRuntime widget = directory.widget(claims.publicKey())
                .filter(w -> "active".equals(w.status()))
                .filter(w -> w.widgetId().equals(claims.widgetId()) && w.orgId().equals(claims.orgId()))
                .orElseThrow(() -> ApiException.unauthorized("Widget session expired. Please reload the chat."));
        if (origin != null) {
            checkOrigin(widget, origin);
        }
        return claims;
    }

    private WidgetRuntime activeWidget(String publicKey) {
        WidgetRuntime widget = directory.widget(publicKey)
                .orElseThrow(() -> ApiException.notFound("Widget"));
        if (!"active".equals(widget.status())) {
            throw ApiException.notFound("Widget");
        }
        return widget;
    }

    private static void checkOrigin(WidgetRuntime widget, String origin) {
        List<String> allowed = widget.allowedOrigins();
        if (allowed == null || allowed.isEmpty() || allowed.contains("*")) {
            return;
        }
        if (origin == null || origin.isBlank()) {
            throw ApiException.forbidden("This widget can only be used from its configured websites.");
        }
        String normalized = origin.toLowerCase(Locale.ROOT).replaceAll("/+$", "");
        boolean ok = allowed.stream().anyMatch(a -> a.equals(normalized) || wildcardMatch(a, normalized));
        if (!ok) {
            throw ApiException.forbidden("This widget can only be used from its configured websites.");
        }
    }

    /** Supports {@code https://*.example.com}. */
    private static boolean wildcardMatch(String pattern, String origin) {
        int star = pattern.indexOf("://*.");
        if (star < 0) {
            return false;
        }
        String scheme = pattern.substring(0, star + 3);
        String suffix = pattern.substring(star + 4);
        return origin.startsWith(scheme) && origin.endsWith(suffix) && origin.length() > scheme.length() + suffix.length();
    }

    private WidgetConfig toConfig(WidgetRuntime widget) {
        AgentConfig config = widget.agent().config() == null ? null : widget.agent().config().normalized();
        String greeting = config == null ? widget.greeting()
                : firstNonBlank(config.chat().welcomeMessage(), widget.greeting(), config.instructions().firstMessage());
        List<String> suggestions = config == null ? List.of() : config.chat().suggestedMessages();
        String agentName = config != null && config.identity().name() != null ? config.identity().name() : widget.agent().name();
        String base = props.publicBaseUrl().replaceAll("/+$", "");
        String snippet = "<script src=\"" + base + "/widget.js\" data-key=\"" + widget.publicKey() + "\" async></script>";
        return new WidgetConfig(widget.widgetId(), agentName, greeting == null ? "Hi! How can we help?" : greeting,
                suggestions, widget.appearance(), snippet);
    }

    private static String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v;
            }
        }
        return null;
    }

    private static String stringOrNull(Object value) {
        return value == null ? null : value.toString();
    }
}

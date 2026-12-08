package com.resolvex.conversation.widget;

import com.resolvex.conversation.ConversationProperties;
import com.resolvex.conversation.api.Dtos.MessageDto;
import com.resolvex.conversation.api.Dtos.PublicChatResponse;
import com.resolvex.conversation.api.Dtos.PublicMessageRequest;
import com.resolvex.conversation.api.Dtos.WidgetConfig;
import com.resolvex.conversation.api.Dtos.WidgetSession;
import com.resolvex.conversation.api.Dtos.WidgetSessionRequest;
import com.resolvex.conversation.realtime.SseHub;
import com.resolvex.conversation.runtime.ChatOrchestrator;
import com.resolvex.conversation.store.ConversationStore;
import com.resolvex.conversation.widget.WidgetTokens.WidgetClaims;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Anonymous API used by the embeddable widget. A visitor first opens a session with the widget's public
 * key, then uses the returned session token ({@code Authorization: Bearer ...}) for messages. The SSE
 * stream takes the token as a query parameter because EventSource cannot send headers.
 */
@RestController
public class PublicChatController {

    private final WidgetService widgets;
    private final ChatOrchestrator orchestrator;
    private final ConversationStore store;
    private final SseHub hub;
    private final RateLimiter limiter;
    private final ConversationProperties props;

    public PublicChatController(WidgetService widgets, ChatOrchestrator orchestrator, ConversationStore store,
                                SseHub hub, RateLimiter limiter, ConversationProperties props) {
        this.widgets = widgets;
        this.orchestrator = orchestrator;
        this.store = store;
        this.hub = hub;
        this.limiter = limiter;
        this.props = props;
    }

    @GetMapping("/v1/public/widget/config")
    public WidgetConfig config(@RequestParam("key") String publicKey,
                               @RequestHeader(value = HttpHeaders.ORIGIN, required = false) String origin) {
        return widgets.config(publicKey, origin);
    }

    @PostMapping("/v1/public/widget/session")
    @ResponseStatus(HttpStatus.CREATED)
    public WidgetSession session(@Valid @RequestBody WidgetSessionRequest request,
                                 @RequestHeader(value = HttpHeaders.ORIGIN, required = false) String origin,
                                 HttpServletRequest http) {
        limiter.check("session:" + clientIp(http), props.sessionsPerMinute());
        return widgets.startSession(request, origin);
    }

    @GetMapping("/v1/public/chat/messages")
    public List<MessageDto> messages(@RequestHeader(HttpHeaders.AUTHORIZATION) String authorization,
                                     @RequestHeader(value = HttpHeaders.ORIGIN, required = false) String origin) {
        WidgetClaims claims = widgets.authorize(bearer(authorization), origin);
        return store.messages(claims.conversationId()).stream()
                .filter(m -> !"system".equals(m.role()))
                .toList();
    }

    @PostMapping("/v1/public/chat/messages")
    public PublicChatResponse send(@RequestHeader(HttpHeaders.AUTHORIZATION) String authorization,
                                   @RequestHeader(value = HttpHeaders.ORIGIN, required = false) String origin,
                                   @Valid @RequestBody PublicMessageRequest request, HttpServletRequest http) {
        WidgetClaims claims = widgets.authorize(bearer(authorization), origin);
        limiter.check("msg:" + claims.conversationId(), props.messagesPerMinute());
        limiter.check("msg-ip:" + clientIp(http), props.messagesPerMinute() * 3);
        return orchestrator.handle(claims.orgId(), claims.conversationId(), request.content(), request.clientMessageId());
    }

    @GetMapping(path = "/v1/public/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(@RequestParam("token") String token) {
        WidgetClaims claims = widgets.authorize(token, null);
        return hub.subscribe(claims.conversationId());
    }

    private static String bearer(String authorization) {
        if (authorization == null || !authorization.regionMatches(true, 0, "Bearer ", 0, 7)) {
            return null;
        }
        return authorization.substring(7).trim();
    }

    /** The gateway appends the caller to X-Forwarded-For; the first hop is the visitor. */
    private static String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}

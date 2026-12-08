package com.resolvex.voice;

import com.resolvex.common.security.CurrentUser;
import com.resolvex.voice.Dtos.CallDetail;
import com.resolvex.voice.Dtos.CallDto;
import com.resolvex.voice.Dtos.CallEvent;
import com.resolvex.voice.Dtos.CallRuntime;
import com.resolvex.voice.Dtos.InboundCallRequest;
import com.resolvex.voice.Dtos.OutboundCallRequest;
import com.resolvex.voice.Dtos.PhoneNumberDto;
import com.resolvex.voice.Dtos.PhoneNumberRequest;
import com.resolvex.voice.Dtos.SearchRequest;
import com.resolvex.voice.Dtos.TestSessionRequest;
import com.resolvex.voice.Dtos.VoiceSession;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class VoiceController {

    private final VoiceService voice;

    public VoiceController(VoiceService voice) {
        this.voice = voice;
    }

    // ---- dashboard

    @PostMapping("/v1/voice/sessions")
    @PreAuthorize("@perm.has('calls:manage')")
    @ResponseStatus(HttpStatus.CREATED)
    public VoiceSession testSession(@Valid @RequestBody TestSessionRequest request) {
        return voice.testSession(CurrentUser.get(), request.agentId());
    }

    @PostMapping("/v1/voice/outbound-calls")
    @PreAuthorize("@perm.has('calls:manage')")
    @ResponseStatus(HttpStatus.CREATED)
    public CallDto outbound(@Valid @RequestBody OutboundCallRequest request) {
        return voice.outbound(CurrentUser.get(), request);
    }

    @GetMapping("/v1/calls")
    @PreAuthorize("@perm.has('calls:read')")
    public List<CallDto> calls(@RequestParam(defaultValue = "100") int limit) {
        return voice.list(CurrentUser.get().orgId(), limit);
    }

    @GetMapping("/v1/calls/{callId}")
    @PreAuthorize("@perm.has('calls:read')")
    public CallDetail call(@PathVariable UUID callId) {
        return voice.detail(CurrentUser.get().orgId(), callId);
    }

    @GetMapping("/v1/voice/numbers")
    @PreAuthorize("@perm.has('calls:read')")
    public List<PhoneNumberDto> numbers() {
        return voice.numbers(CurrentUser.get().orgId());
    }

    @PostMapping("/v1/voice/numbers")
    @PreAuthorize("@perm.has('calls:manage')")
    @ResponseStatus(HttpStatus.CREATED)
    public PhoneNumberDto addNumber(@Valid @RequestBody PhoneNumberRequest request) {
        return voice.addNumber(CurrentUser.get(), request);
    }

    @DeleteMapping("/v1/voice/numbers/{id}")
    @PreAuthorize("@perm.has('calls:manage')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeNumber(@PathVariable UUID id) {
        voice.removeNumber(CurrentUser.get(), id);
    }

    /** LiveKit server webhook; authenticated by its signed Authorization header, not a user token. */
    @PostMapping(path = "/v1/voice/webhooks/livekit", consumes = {"application/webhook+json", "application/json"})
    public void livekitWebhook(@RequestBody String body,
                               @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
        voice.webhook(body, authorization);
    }

    // ---- voice worker (internal token)

    @PostMapping("/internal/calls/inbound")
    public CallRuntime inbound(@Valid @RequestBody InboundCallRequest request) {
        return voice.inbound(request);
    }

    @GetMapping("/internal/calls/by-room/{room}/runtime")
    public CallRuntime runtime(@PathVariable String room) {
        return voice.runtimeByRoom(room);
    }

    @PostMapping("/internal/calls/{callId}/events")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void event(@PathVariable UUID callId, @Valid @RequestBody CallEvent event) {
        voice.event(callId, event);
    }

    @PostMapping("/internal/calls/{callId}/search")
    public List<Map<String, Object>> search(@PathVariable UUID callId, @Valid @RequestBody SearchRequest request) {
        return voice.search(callId, request.query(), request.topK());
    }
}

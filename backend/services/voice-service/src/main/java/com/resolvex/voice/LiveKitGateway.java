package com.resolvex.voice;

import com.resolvex.common.web.ApiException;
import io.livekit.server.AccessToken;
import io.livekit.server.AgentDispatchServiceClient;
import io.livekit.server.CreateSipParticipantOptions;
import io.livekit.server.RoomJoin;
import io.livekit.server.RoomName;
import io.livekit.server.RoomServiceClient;
import io.livekit.server.SipServiceClient;
import io.livekit.server.WebhookReceiver;
import java.io.IOException;
import java.time.Duration;
import livekit.LivekitWebhook.WebhookEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import retrofit2.Call;
import retrofit2.Response;

/** Thin wrapper over the LiveKit server SDK: rooms, agent dispatch, SIP dial-out, tokens and webhooks. */
@Component
public class LiveKitGateway {

    private static final Logger log = LoggerFactory.getLogger(LiveKitGateway.class);

    private final VoiceProperties props;
    private final RoomServiceClient rooms;
    private final AgentDispatchServiceClient dispatch;
    private final SipServiceClient sip;
    private final WebhookReceiver webhooks;

    public LiveKitGateway(VoiceProperties props) {
        this.props = props;
        String url = props.httpUrl();
        this.rooms = RoomServiceClient.createClient(url, props.livekitApiKey(), props.livekitApiSecret());
        this.dispatch = AgentDispatchServiceClient.createClient(url, props.livekitApiKey(), props.livekitApiSecret());
        this.sip = SipServiceClient.createClient(url, props.livekitApiKey(), props.livekitApiSecret());
        this.webhooks = new WebhookReceiver(props.livekitApiKey(), props.livekitApiSecret());
    }

    /** Creates the room (with call metadata) and dispatches the voice worker into it. */
    public void prepareRoom(String room, String metadata) {
        execute(rooms.createRoom(room, 120, 6, null, metadata), "create room");
        execute(dispatch.createDispatch(room, props.agentName(), metadata), "dispatch voice agent");
    }

    public void requireOutboundTrunk() {
        if (props.sipOutboundTrunkId() == null || props.sipOutboundTrunkId().isBlank()) {
            throw ApiException.unavailable("sip_not_configured",
                    "Outbound calling is not configured (set LIVEKIT_SIP_OUTBOUND_TRUNK_ID).");
        }
    }

    public String dialOut(String room, String toNumber, String fromNumber, String metadata) {
        requireOutboundTrunk();
        CreateSipParticipantOptions options = new CreateSipParticipantOptions("caller", "Customer", metadata, null,
                fromNumber, null, null, false, false, false, false, 30, null, null);
        var participant = execute(sip.createSipParticipant(props.sipOutboundTrunkId(), toNumber, room, options),
                "dial out");
        return participant == null ? null : participant.getParticipantId();
    }

    public String participantToken(String room, String identity, String name, Duration ttl) {
        AccessToken token = new AccessToken(props.livekitApiKey(), props.livekitApiSecret());
        token.setIdentity(identity);
        token.setName(name);
        token.setTtl(ttl.toMillis());
        token.addGrants(new RoomJoin(true), new RoomName(room));
        return token.toJwt();
    }

    /** Verifies the webhook signature (Authorization header) and body hash; throws on tampering. */
    public WebhookEvent receive(String body, String authorization) {
        try {
            return webhooks.receive(body, authorization);
        } catch (Exception e) {
            throw ApiException.unauthorized("Invalid LiveKit webhook signature.");
        }
    }

    public String clientUrl() {
        return props.livekitUrl();
    }

    private static <T> T execute(Call<T> call, String what) {
        try {
            Response<T> response = call.execute();
            if (!response.isSuccessful()) {
                String body = response.errorBody() == null ? "" : response.errorBody().string();
                log.warn("LiveKit {} failed: HTTP {} {}", what, response.code(), body);
                throw ApiException.unavailable("voice_unavailable", "Voice service error: could not " + what + ".");
            }
            return response.body();
        } catch (IOException e) {
            log.warn("LiveKit {} failed: {}", what, e.getMessage());
            throw ApiException.unavailable("voice_unavailable", "Voice infrastructure is unreachable.");
        }
    }
}

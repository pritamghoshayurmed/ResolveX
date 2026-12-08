package com.resolvex.common.events;

import com.resolvex.common.security.CurrentUser;
import java.util.Map;
import java.util.UUID;

/** Payload of {@link EventTypes#AUDIT_RECORDED}. */
public record AuditEvent(UUID orgId, UUID actorUserId, String actorName, String actorEmail, String action,
                         String targetType, String targetId, Map<String, Object> details) {

    public static AuditEvent by(CurrentUser user, String action, String targetType, Object targetId,
                                Map<String, Object> details) {
        return new AuditEvent(user.orgId(), user.userId(), user.name(), user.email(), action, targetType,
                targetId == null ? null : targetId.toString(), details == null ? Map.of() : details);
    }

    public static AuditEvent system(UUID orgId, String action, String targetType, Object targetId,
                                    Map<String, Object> details) {
        return new AuditEvent(orgId, null, "System", null, action, targetType,
                targetId == null ? null : targetId.toString(), details == null ? Map.of() : details);
    }
}

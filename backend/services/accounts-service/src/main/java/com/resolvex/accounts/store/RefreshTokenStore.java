package com.resolvex.accounts.store;

import com.resolvex.common.json.Db;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class RefreshTokenStore {

    public record RefreshToken(UUID id, UUID userId, UUID orgId, UUID familyId, Instant expiresAt, Instant revokedAt) {
    }

    private final JdbcClient jdbc;

    public RefreshTokenStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(UUID id, UUID userId, UUID orgId, String tokenHash, UUID familyId, Instant expiresAt) {
        jdbc.sql("""
                        insert into refresh_tokens (id, user_id, org_id, token_hash, family_id, expires_at)
                        values (?, ?, ?, ?, ?, ?)""")
                .params(id, userId, orgId, tokenHash, familyId, Db.ts(expiresAt))
                .update();
    }

    /** Locks the row so two concurrent refreshes with the same token cannot both rotate it. */
    public Optional<RefreshToken> findForUpdate(String tokenHash) {
        return jdbc.sql("select * from refresh_tokens where token_hash = ? for update").param(tokenHash)
                .query((rs, i) -> new RefreshToken(Db.uuid(rs, "id"), Db.uuid(rs, "user_id"), Db.uuid(rs, "org_id"),
                        Db.uuid(rs, "family_id"), Db.instant(rs, "expires_at"), Db.instant(rs, "revoked_at")))
                .optional();
    }

    public void revoke(UUID id) {
        jdbc.sql("update refresh_tokens set revoked_at = now() where id = ? and revoked_at is null").param(id).update();
    }

    public void revokeFamily(UUID familyId) {
        jdbc.sql("update refresh_tokens set revoked_at = now() where family_id = ? and revoked_at is null")
                .param(familyId).update();
    }

    public void revokeByHash(String tokenHash) {
        jdbc.sql("update refresh_tokens set revoked_at = now() where token_hash = ? and revoked_at is null")
                .param(tokenHash).update();
    }

    /** Signed-in devices: rotation families that still hold a live token. */
    public long countActiveFamilies(UUID userId) {
        return jdbc.sql("""
                        select count(distinct family_id) from refresh_tokens
                        where user_id = ? and revoked_at is null and expires_at > now()""")
                .param(userId).query(Long.class).single();
    }

    public int revokeAllForUser(UUID userId) {
        return jdbc.sql("update refresh_tokens set revoked_at = now() where user_id = ? and revoked_at is null")
                .param(userId).update();
    }

    public int purgeExpired() {
        return jdbc.sql("delete from refresh_tokens where expires_at < now() - interval '1 day'").update();
    }
}

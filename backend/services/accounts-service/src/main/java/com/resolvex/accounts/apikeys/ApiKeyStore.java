package com.resolvex.accounts.apikeys;

import com.resolvex.accounts.api.Dtos.ApiKeyDto;
import com.resolvex.common.json.Db;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class ApiKeyStore {

    /** Who a key acts for; resolved when it is exchanged for an access token. */
    public record KeyOwner(UUID id, UUID orgId, UUID createdBy) {
    }

    private static final String SELECT = """
            select k.*, u.full_name as created_by_name
            from api_keys k left join users u on u.id = k.created_by""";

    private final JdbcClient jdbc;

    public ApiKeyStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(UUID id, UUID orgId, String name, String prefix, String lastFour, String hash, UUID createdBy) {
        jdbc.sql("""
                        insert into api_keys (id, org_id, name, prefix, last_four, key_hash, created_by)
                        values (?, ?, ?, ?, ?, ?, ?)""")
                .params(id, orgId, name, prefix, lastFour, hash, createdBy)
                .update();
    }

    public List<ApiKeyDto> list(UUID orgId) {
        return jdbc.sql(SELECT + " where k.org_id = ? order by k.revoked_at is not null, k.created_at desc")
                .param(orgId).query(ApiKeyStore::map).list();
    }

    public Optional<ApiKeyDto> find(UUID orgId, UUID id) {
        return jdbc.sql(SELECT + " where k.org_id = ? and k.id = ?").params(orgId, id).query(ApiKeyStore::map)
                .optional();
    }

    /** Replaces the secret in place: the old key stops working immediately. */
    public void rotate(UUID orgId, UUID id, String prefix, String lastFour, String hash) {
        jdbc.sql("""
                        update api_keys set prefix = ?, last_four = ?, key_hash = ?, rotated_at = now(),
                          last_used_at = null, revoked_at = null
                        where org_id = ? and id = ?""")
                .params(prefix, lastFour, hash, orgId, id)
                .update();
    }

    public void revoke(UUID orgId, UUID id) {
        jdbc.sql("update api_keys set revoked_at = now() where org_id = ? and id = ? and revoked_at is null")
                .params(orgId, id).update();
    }

    public Optional<KeyOwner> findActiveByHash(String hash) {
        return jdbc.sql("select id, org_id, created_by from api_keys where key_hash = ? and revoked_at is null")
                .param(hash)
                .query((rs, i) -> new KeyOwner(Db.uuid(rs, "id"), Db.uuid(rs, "org_id"), Db.uuid(rs, "created_by")))
                .optional();
    }

    public void touch(UUID id) {
        jdbc.sql("update api_keys set last_used_at = now() where id = ?").param(id).update();
    }

    static ApiKeyDto map(ResultSet rs, int row) throws SQLException {
        String masked = rs.getString("prefix") + "••••••••" + rs.getString("last_four");
        String status = rs.getTimestamp("revoked_at") == null ? "active" : "revoked";
        return new ApiKeyDto(Db.uuid(rs, "id"), rs.getString("name"), masked, status,
                rs.getString("created_by_name"), Db.instant(rs, "created_at"), Db.instant(rs, "rotated_at"),
                Db.instant(rs, "last_used_at"), Db.instant(rs, "revoked_at"));
    }
}

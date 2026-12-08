package com.resolvex.accounts.store;

import com.resolvex.common.json.Db;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class RoleStore {

    public record Role(UUID id, UUID orgId, String key, String name, String description, int rank,
                       boolean isSystem, boolean isOwner, List<String> permissions) {
    }

    public record RoleWithCount(Role role, long memberCount) {
    }

    private final JdbcClient jdbc;

    public RoleStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(Role role) {
        jdbc.sql("""
                        insert into roles (id, org_id, key, name, description, rank, is_system, is_owner, permissions)
                        values (?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb)""")
                .params(role.id(), role.orgId(), role.key(), role.name(), role.description(), role.rank(),
                        role.isSystem(), role.isOwner(), Db.json(role.permissions()))
                .update();
    }

    public Optional<Role> find(UUID orgId, UUID id) {
        return jdbc.sql("select * from roles where org_id = ? and id = ?").params(orgId, id)
                .query(RoleStore::map).optional();
    }

    public Optional<Role> findByKey(UUID orgId, String key) {
        return jdbc.sql("select * from roles where org_id = ? and key = ?").params(orgId, key)
                .query(RoleStore::map).optional();
    }

    public List<RoleWithCount> listWithCounts(UUID orgId) {
        return jdbc.sql("""
                        select r.*, (select count(*) from memberships m where m.role_id = r.id) as member_count
                        from roles r where r.org_id = ? order by r.rank desc, r.name""")
                .param(orgId)
                .query((rs, i) -> new RoleWithCount(map(rs, i), rs.getLong("member_count")))
                .list();
    }

    public boolean keyExists(UUID orgId, String key) {
        return jdbc.sql("select exists(select 1 from roles where org_id = ? and key = ?)").params(orgId, key)
                .query(Boolean.class).single();
    }

    public long memberCount(UUID roleId) {
        return jdbc.sql("select count(*) from memberships where role_id = ?").param(roleId).query(Long.class).single();
    }

    public long pendingInvitationCount(UUID roleId) {
        return jdbc.sql("select count(*) from invitations where role_id = ? and status in ('pending', 'pending_approval')")
                .param(roleId).query(Long.class).single();
    }

    public void delete(UUID orgId, UUID id) {
        jdbc.sql("delete from roles where org_id = ? and id = ?").params(orgId, id).update();
    }

    static Role map(ResultSet rs, int row) throws SQLException {
        return new Role(Db.uuid(rs, "id"), Db.uuid(rs, "org_id"), rs.getString("key"), rs.getString("name"),
                rs.getString("description"), rs.getInt("rank"), rs.getBoolean("is_system"),
                rs.getBoolean("is_owner"), Db.jsonList(rs, "permissions"));
    }
}

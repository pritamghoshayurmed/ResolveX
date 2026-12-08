package com.resolvex.accounts.store;

import com.resolvex.accounts.api.Dtos.MemberDto;
import com.resolvex.accounts.api.Dtos.WorkspaceDto;
import com.resolvex.accounts.store.OrganizationStore.Organization;
import com.resolvex.common.json.Db;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class MembershipStore {

    public record Membership(UUID id, UUID orgId, UUID userId, UUID roleId, UUID departmentId, String status,
                             String presence, Instant lastActiveAt, Instant joinedAt) {
    }

    public record MemberFilter(String query, String presence, UUID roleId, UUID departmentId, String status) {
    }

    private static final String MEMBER_SELECT = """
            select m.id, m.user_id, u.full_name, u.email, u.avatar_url, m.role_id, r.name as role_name,
                   r.rank as role_rank, m.department_id, d.name as department_name, m.status, m.presence,
                   m.last_active_at, m.joined_at
            from memberships m
            join users u on u.id = m.user_id
            join roles r on r.id = m.role_id
            left join departments d on d.id = m.department_id
            """;

    private final JdbcClient jdbc;

    public MembershipStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(Membership m) {
        jdbc.sql("""
                        insert into memberships (id, org_id, user_id, role_id, department_id, status, presence, last_active_at)
                        values (?, ?, ?, ?, ?, ?, ?, ?)""")
                .params(m.id(), m.orgId(), m.userId(), m.roleId(), m.departmentId(), m.status(), m.presence(),
                        Db.ts(m.lastActiveAt()))
                .update();
    }

    public Optional<Membership> find(UUID orgId, UUID membershipId) {
        return jdbc.sql("select * from memberships where org_id = ? and id = ?").params(orgId, membershipId)
                .query(MembershipStore::map).optional();
    }

    public Optional<Membership> findForUser(UUID orgId, UUID userId) {
        return jdbc.sql("select * from memberships where org_id = ? and user_id = ?").params(orgId, userId)
                .query(MembershipStore::map).optional();
    }

    /** The workspace a user lands in after login: the active membership used most recently. */
    public Optional<Membership> mostRecentActive(UUID userId) {
        return jdbc.sql("""
                        select * from memberships where user_id = ? and status = 'active'
                        order by last_active_at desc nulls last, joined_at desc limit 1""")
                .param(userId).query(MembershipStore::map).optional();
    }

    public List<WorkspaceDto> workspaces(UUID userId) {
        return jdbc.sql("""
                        select o.*, m.id as membership_id, r.name as role_name, r.id as role_id
                        from memberships m
                        join organizations o on o.id = m.org_id
                        join roles r on r.id = m.role_id
                        where m.user_id = ? and m.status = 'active'
                        order by o.name""")
                .param(userId)
                .query((rs, i) -> {
                    Organization org = OrganizationStore.map(rs, i);
                    return new WorkspaceDto(com.resolvex.accounts.org.OrganizationMapper.toDto(org),
                            Db.uuid(rs, "membership_id"), rs.getString("role_name"), Db.uuid(rs, "role_id"));
                })
                .list();
    }

    public void touch(UUID orgId, UUID userId) {
        jdbc.sql("update memberships set last_active_at = now(), presence = 'online' where org_id = ? and user_id = ?")
                .params(orgId, userId).update();
    }

    public void update(UUID orgId, UUID membershipId, UUID roleId, UUID departmentId, boolean setDepartment,
                       String status, String presence) {
        jdbc.sql("""
                        update memberships set
                          role_id = coalesce(?, role_id),
                          department_id = case when ? then ? else department_id end,
                          status = coalesce(?, status),
                          presence = coalesce(?, presence)
                        where org_id = ? and id = ?""")
                .params(roleId, setDepartment, departmentId, status, presence, orgId, membershipId)
                .update();
    }

    public void delete(UUID orgId, UUID membershipId) {
        jdbc.sql("delete from memberships where org_id = ? and id = ?").params(orgId, membershipId).update();
    }

    public long countOwners(UUID orgId) {
        return jdbc.sql("""
                        select count(*) from memberships m join roles r on r.id = m.role_id
                        where m.org_id = ? and r.is_owner and m.status = 'active'""")
                .param(orgId).query(Long.class).single();
    }

    public long countActive(UUID orgId) {
        return jdbc.sql("select count(*) from memberships where org_id = ? and status = 'active'")
                .param(orgId).query(Long.class).single();
    }

    public Optional<MemberDto> member(UUID orgId, UUID membershipId) {
        return jdbc.sql(MEMBER_SELECT + " where m.org_id = ? and m.id = ?").params(orgId, membershipId)
                .query(MembershipStore::mapMember).optional();
    }

    public long countMembers(UUID orgId, MemberFilter filter) {
        List<Object> params = new ArrayList<>();
        String where = where(orgId, filter, params);
        return jdbc.sql("select count(*) from memberships m join users u on u.id = m.user_id " + where)
                .params(params).query(Long.class).single();
    }

    public List<MemberDto> listMembers(UUID orgId, MemberFilter filter, int limit, int offset) {
        List<Object> params = new ArrayList<>();
        String where = where(orgId, filter, params);
        params.add(limit);
        params.add(offset);
        return jdbc.sql(MEMBER_SELECT + where + " order by r.rank desc, u.full_name limit ? offset ?")
                .params(params).query(MembershipStore::mapMember).list();
    }

    private static String where(UUID orgId, MemberFilter filter, List<Object> params) {
        StringBuilder sql = new StringBuilder(" where m.org_id = ?");
        params.add(orgId);
        if (filter.query() != null && !filter.query().isBlank()) {
            sql.append(" and (u.full_name ilike ? or u.email ilike ?)");
            String like = Db.likePattern(filter.query().trim());
            params.add(like);
            params.add(like);
        }
        if (filter.presence() != null && !filter.presence().isBlank() && !"all".equals(filter.presence())) {
            sql.append(" and m.presence = ?");
            params.add(filter.presence());
        }
        if (filter.roleId() != null) {
            sql.append(" and m.role_id = ?");
            params.add(filter.roleId());
        }
        if (filter.departmentId() != null) {
            sql.append(" and m.department_id = ?");
            params.add(filter.departmentId());
        }
        if (filter.status() != null && !filter.status().isBlank() && !"all".equals(filter.status())) {
            sql.append(" and m.status = ?");
            params.add(filter.status());
        }
        return sql.toString();
    }

    static Membership map(ResultSet rs, int row) throws SQLException {
        return new Membership(Db.uuid(rs, "id"), Db.uuid(rs, "org_id"), Db.uuid(rs, "user_id"),
                Db.uuid(rs, "role_id"), Db.uuid(rs, "department_id"), rs.getString("status"),
                rs.getString("presence"), Db.instant(rs, "last_active_at"), Db.instant(rs, "joined_at"));
    }

    static MemberDto mapMember(ResultSet rs, int row) throws SQLException {
        return new MemberDto(Db.uuid(rs, "id"), Db.uuid(rs, "user_id"), rs.getString("full_name"),
                rs.getString("email"), rs.getString("avatar_url"), Db.uuid(rs, "role_id"), rs.getString("role_name"),
                rs.getInt("role_rank"), Db.uuid(rs, "department_id"), rs.getString("department_name"),
                rs.getString("status"), rs.getString("presence"), Db.instant(rs, "last_active_at"),
                Db.instant(rs, "joined_at"));
    }
}

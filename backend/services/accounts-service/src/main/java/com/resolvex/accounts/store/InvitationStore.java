package com.resolvex.accounts.store;

import com.resolvex.accounts.api.Dtos.InvitationDto;
import com.resolvex.common.json.Db;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class InvitationStore {

    public record Invitation(UUID id, UUID orgId, String email, UUID roleId, UUID departmentId, String status,
                             Instant expiresAt) {
    }

    private static final String SELECT = """
            select i.*, r.name as role_name, d.name as department_name
            from invitations i
            join roles r on r.id = i.role_id
            left join departments d on d.id = i.department_id
            """;

    private final JdbcClient jdbc;

    public InvitationStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(UUID id, UUID orgId, String email, UUID roleId, UUID departmentId, String tokenHash,
                       String status, UUID invitedBy, String invitedByName, Instant expiresAt) {
        jdbc.sql("""
                        insert into invitations (id, org_id, email, role_id, department_id, token_hash, status,
                                                 invited_by_user_id, invited_by_name, expires_at)
                        values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""")
                .params(id, orgId, email, roleId, departmentId, tokenHash, status, invitedBy, invitedByName,
                        Db.ts(expiresAt))
                .update();
    }

    public List<InvitationDto> listOpen(UUID orgId) {
        return jdbc.sql(SELECT + """
                         where i.org_id = ? and i.status in ('pending', 'pending_approval')
                         order by i.created_at desc""")
                .param(orgId).query((rs, i) -> toDto(rs, null)).list();
    }

    public Optional<InvitationDto> dto(UUID orgId, UUID id, String inviteUrl) {
        return jdbc.sql(SELECT + " where i.org_id = ? and i.id = ?").params(orgId, id)
                .query((rs, i) -> toDto(rs, inviteUrl)).optional();
    }

    public Optional<Invitation> find(UUID orgId, UUID id) {
        return jdbc.sql("select * from invitations where org_id = ? and id = ?").params(orgId, id)
                .query(InvitationStore::map).optional();
    }

    public Optional<Invitation> findByTokenHash(String tokenHash) {
        return jdbc.sql("select * from invitations where token_hash = ?").param(tokenHash)
                .query(InvitationStore::map).optional();
    }

    public boolean openInvitationExists(UUID orgId, String email) {
        return jdbc.sql("""
                        select exists(select 1 from invitations where org_id = ? and lower(email) = lower(?)
                        and status in ('pending', 'pending_approval') and expires_at > now())""")
                .params(orgId, email).query(Boolean.class).single();
    }

    public long countOpen(UUID orgId) {
        return jdbc.sql("select count(*) from invitations where org_id = ? and status in ('pending', 'pending_approval')")
                .param(orgId).query(Long.class).single();
    }

    public void setStatus(UUID id, String status) {
        jdbc.sql("update invitations set status = ?, accepted_at = case when ? = 'accepted' then now() else accepted_at end where id = ?")
                .params(status, status, id).update();
    }

    static Invitation map(ResultSet rs, int row) throws SQLException {
        return new Invitation(Db.uuid(rs, "id"), Db.uuid(rs, "org_id"), rs.getString("email"),
                Db.uuid(rs, "role_id"), Db.uuid(rs, "department_id"), rs.getString("status"),
                Db.instant(rs, "expires_at"));
    }

    private static InvitationDto toDto(ResultSet rs, String inviteUrl) throws SQLException {
        Instant expiresAt = Db.instant(rs, "expires_at");
        String status = rs.getString("status");
        if (("pending".equals(status) || "pending_approval".equals(status)) && expiresAt.isBefore(Instant.now())) {
            status = "expired";
        }
        return new InvitationDto(Db.uuid(rs, "id"), rs.getString("email"), Db.uuid(rs, "role_id"),
                rs.getString("role_name"), Db.uuid(rs, "department_id"), rs.getString("department_name"), status,
                expiresAt, Db.instant(rs, "created_at"), rs.getString("invited_by_name"), inviteUrl);
    }
}

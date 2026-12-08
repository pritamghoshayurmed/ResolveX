package com.resolvex.agent.store;

import com.resolvex.agent.api.Dtos.AgentDto;
import com.resolvex.agent.api.Dtos.AgentVersionDto;
import com.resolvex.common.agent.AgentConfig;
import com.resolvex.common.json.Db;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class AgentStore {

    private final JdbcClient jdbc;

    public AgentStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** @return false when the organization already has an agent of this type. */
    public boolean insert(UUID id, UUID orgId, String type, String name, AgentConfig config) {
        return jdbc.sql("""
                        insert into agents (id, org_id, type, name, status, draft_config)
                        values (?, ?, ?, ?, 'draft', ?::jsonb) on conflict (org_id, type) do nothing""")
                .params(id, orgId, type, name, Db.json(config))
                .update() == 1;
    }

    public List<AgentDto> list(UUID orgId) {
        return jdbc.sql("select * from agents where org_id = ? and status <> 'archived' order by type")
                .param(orgId).query(AgentStore::map).list();
    }

    public Optional<AgentDto> find(UUID orgId, UUID id) {
        return jdbc.sql("select * from agents where org_id = ? and id = ?").params(orgId, id)
                .query(AgentStore::map).optional();
    }

    public Optional<AgentDto> findForUpdate(UUID orgId, UUID id) {
        return jdbc.sql("select * from agents where org_id = ? and id = ? for update").params(orgId, id)
                .query(AgentStore::map).optional();
    }

    public Optional<AgentDto> findByType(UUID orgId, String type) {
        return jdbc.sql("select * from agents where org_id = ? and type = ?").params(orgId, type)
                .query(AgentStore::map).optional();
    }

    public Optional<AgentDto> findById(UUID id) {
        return jdbc.sql("select * from agents where id = ?").param(id).query(AgentStore::map).optional();
    }

    public void updateDraft(UUID id, String name, AgentConfig config) {
        jdbc.sql("update agents set name = ?, draft_config = ?::jsonb, updated_at = now() where id = ?")
                .params(name, Db.json(config), id).update();
    }

    public void setPublished(UUID id, UUID versionId, int version, String status) {
        jdbc.sql("""
                        update agents set published_version_id = ?, published_version = ?, status = ?, updated_at = now()
                        where id = ?""")
                .params(versionId, version, status, id).update();
    }

    public void setStatus(UUID id, String status) {
        jdbc.sql("update agents set status = ?, updated_at = now() where id = ?").params(status, id).update();
    }

    public int nextVersion(UUID agentId) {
        return jdbc.sql("select coalesce(max(version), 0) + 1 from agent_versions where agent_id = ?")
                .param(agentId).query(Integer.class).single();
    }

    public void insertVersion(UUID id, UUID agentId, UUID orgId, int version, AgentConfig config, String changelog,
                              UUID createdBy) {
        jdbc.sql("""
                        insert into agent_versions (id, agent_id, org_id, version, config, changelog, created_by, published_at)
                        values (?, ?, ?, ?, ?::jsonb, ?, ?, now())""")
                .params(id, agentId, orgId, version, Db.json(config), changelog, createdBy).update();
    }

    public List<AgentVersionDto> versions(UUID agentId) {
        return jdbc.sql("select * from agent_versions where agent_id = ? order by version desc")
                .param(agentId).query(AgentStore::mapVersion).list();
    }

    public Optional<AgentVersionDto> version(UUID agentId, int version) {
        return jdbc.sql("select * from agent_versions where agent_id = ? and version = ?").params(agentId, version)
                .query(AgentStore::mapVersion).optional();
    }

    public Optional<AgentVersionDto> versionById(UUID versionId) {
        return jdbc.sql("select * from agent_versions where id = ?").param(versionId)
                .query(AgentStore::mapVersion).optional();
    }

    static AgentDto map(ResultSet rs, int row) throws SQLException {
        return new AgentDto(Db.uuid(rs, "id"), Db.uuid(rs, "org_id"), rs.getString("name"), rs.getString("type"),
                rs.getString("status"), AgentConfig.fromMap(Db.jsonMap(rs, "draft_config")),
                Db.uuid(rs, "published_version_id"), Db.intOrNull(rs, "published_version"),
                Db.instant(rs, "created_at"), Db.instant(rs, "updated_at"));
    }

    static AgentVersionDto mapVersion(ResultSet rs, int row) throws SQLException {
        return new AgentVersionDto(Db.uuid(rs, "id"), Db.uuid(rs, "agent_id"), rs.getInt("version"),
                AgentConfig.fromMap(Db.jsonMap(rs, "config")), rs.getString("changelog"),
                Db.instant(rs, "created_at"), Db.instant(rs, "published_at"));
    }
}

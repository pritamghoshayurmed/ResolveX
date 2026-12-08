package com.resolvex.agent.store;

import com.resolvex.agent.api.Dtos.WidgetDto;
import com.resolvex.common.json.Db;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class WidgetStore {

    private final JdbcClient jdbc;

    public WidgetStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(UUID id, UUID orgId, UUID agentId, String name, String publicKey, List<String> origins,
                       Map<String, Object> appearance, String greeting) {
        jdbc.sql("""
                        insert into widgets (id, org_id, agent_id, name, public_key, allowed_origins, appearance, greeting)
                        values (?, ?, ?, ?, ?, ?::jsonb, ?::jsonb, ?)""")
                .params(id, orgId, agentId, name, publicKey, Db.json(origins), Db.json(appearance), greeting)
                .update();
    }

    public List<WidgetDto> list(UUID orgId) {
        return jdbc.sql("select * from widgets where org_id = ? order by created_at").param(orgId)
                .query(WidgetStore::map).list();
    }

    public Optional<WidgetDto> find(UUID orgId, UUID id) {
        return jdbc.sql("select * from widgets where org_id = ? and id = ?").params(orgId, id)
                .query(WidgetStore::map).optional();
    }

    public Optional<WidgetDto> findByPublicKey(String publicKey) {
        return jdbc.sql("select * from widgets where public_key = ?").param(publicKey)
                .query(WidgetStore::map).optional();
    }

    public void update(UUID id, String name, String status, List<String> origins, String greeting,
                       Map<String, Object> appearance) {
        jdbc.sql("""
                        update widgets set
                          name = coalesce(?, name),
                          status = coalesce(?, status),
                          allowed_origins = coalesce(?::jsonb, allowed_origins),
                          greeting = coalesce(?, greeting),
                          appearance = case when ?::jsonb is null then appearance else appearance || ?::jsonb end,
                          updated_at = now()
                        where id = ?""")
                .params(name, status, origins == null ? null : Db.json(origins), greeting,
                        appearance == null ? null : Db.json(appearance), appearance == null ? null : Db.json(appearance),
                        id)
                .update();
    }

    public void rotateKey(UUID id, String publicKey) {
        jdbc.sql("update widgets set public_key = ?, updated_at = now() where id = ?").params(publicKey, id).update();
    }

    static WidgetDto map(ResultSet rs, int row) throws SQLException {
        return new WidgetDto(Db.uuid(rs, "id"), Db.uuid(rs, "org_id"), Db.uuid(rs, "agent_id"), rs.getString("name"),
                rs.getString("public_key"), rs.getString("status"), Db.jsonList(rs, "allowed_origins"),
                Db.jsonMap(rs, "appearance"), rs.getString("greeting"), Db.instant(rs, "created_at"),
                Db.instant(rs, "updated_at"));
    }
}

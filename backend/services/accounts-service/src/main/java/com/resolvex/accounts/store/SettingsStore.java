package com.resolvex.accounts.store;

import com.resolvex.common.json.Db;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class SettingsStore {

    private final JdbcClient jdbc;

    public SettingsStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Map<String, Object> all(UUID orgId) {
        Map<String, Object> result = new LinkedHashMap<>();
        jdbc.sql("select section, data from org_settings where org_id = ? order by section").param(orgId)
                .query(rs -> {
                    result.put(rs.getString("section"), Db.jsonMap(rs, "data"));
                });
        return result;
    }

    public Map<String, Object> section(UUID orgId, String section) {
        return jdbc.sql("select data from org_settings where org_id = ? and section = ?").params(orgId, section)
                .query((rs, i) -> Db.jsonMap(rs, "data")).optional().orElseGet(LinkedHashMap::new);
    }

    /** Shallow-merges {@code values} into the stored section and returns the result. */
    public Map<String, Object> merge(UUID orgId, String section, Map<String, Object> values) {
        return jdbc.sql("""
                        insert into org_settings (org_id, section, data) values (?, ?, ?::jsonb)
                        on conflict (org_id, section)
                        do update set data = org_settings.data || excluded.data, updated_at = now()
                        returning data""")
                .params(orgId, section, Db.json(values))
                .query((rs, i) -> Db.jsonMap(rs, "data"))
                .single();
    }
}

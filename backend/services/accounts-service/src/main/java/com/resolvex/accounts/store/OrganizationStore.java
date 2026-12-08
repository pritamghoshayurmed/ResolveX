package com.resolvex.accounts.store;

import com.resolvex.common.json.Db;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class OrganizationStore {

    public record Organization(UUID id, String name, String slug, String industry, String plan, String planStatus,
                               Instant trialEndsAt, Instant createdAt) {
    }

    private final JdbcClient jdbc;

    public OrganizationStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(Organization org) {
        jdbc.sql("""
                        insert into organizations (id, name, slug, industry, plan, plan_status, trial_ends_at)
                        values (?, ?, ?, ?, ?, ?, ?)""")
                .params(org.id(), org.name(), org.slug(), org.industry(), org.plan(), org.planStatus(),
                        Db.ts(org.trialEndsAt()))
                .update();
    }

    public Optional<Organization> find(UUID id) {
        return jdbc.sql("select * from organizations where id = ?").param(id).query(OrganizationStore::map).optional();
    }

    public boolean slugExists(String slug) {
        return jdbc.sql("select exists(select 1 from organizations where slug = ?)").param(slug)
                .query(Boolean.class).single();
    }

    public void update(UUID id, String name, String industry) {
        jdbc.sql("""
                        update organizations set name = coalesce(?, name), industry = coalesce(?, industry),
                        updated_at = now() where id = ?""")
                .params(name, industry, id)
                .update();
    }

    static Organization map(ResultSet rs, int row) throws SQLException {
        return new Organization(Db.uuid(rs, "id"), rs.getString("name"), rs.getString("slug"),
                rs.getString("industry"), rs.getString("plan"), rs.getString("plan_status"),
                Db.instant(rs, "trial_ends_at"), Db.instant(rs, "created_at"));
    }
}

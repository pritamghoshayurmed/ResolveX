package com.resolvex.accounts.store;

import com.resolvex.accounts.api.Dtos.DepartmentDto;
import com.resolvex.common.json.Db;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class DepartmentStore {

    private final JdbcClient jdbc;

    public DepartmentStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(UUID id, UUID orgId, String name, String description) {
        jdbc.sql("insert into departments (id, org_id, name, description) values (?, ?, ?, ?)")
                .params(id, orgId, name, description == null ? "" : description)
                .update();
    }

    public boolean exists(UUID orgId, UUID id) {
        return jdbc.sql("select exists(select 1 from departments where org_id = ? and id = ?)").params(orgId, id)
                .query(Boolean.class).single();
    }

    public boolean nameExists(UUID orgId, String name) {
        return jdbc.sql("select exists(select 1 from departments where org_id = ? and lower(name) = lower(?))")
                .params(orgId, name).query(Boolean.class).single();
    }

    public Optional<DepartmentDto> find(UUID orgId, UUID id) {
        return list(orgId).stream().filter(d -> d.id().equals(id)).findFirst();
    }

    public List<DepartmentDto> list(UUID orgId) {
        return jdbc.sql("""
                        select d.*, (select count(*) from memberships m where m.department_id = d.id) as member_count
                        from departments d where d.org_id = ? order by d.name""")
                .param(orgId)
                .query((rs, i) -> new DepartmentDto(Db.uuid(rs, "id"), rs.getString("name"),
                        rs.getString("description"), rs.getLong("member_count")))
                .list();
    }

    public int delete(UUID orgId, UUID id) {
        return jdbc.sql("delete from departments where org_id = ? and id = ?").params(orgId, id).update();
    }
}

package com.resolvex.accounts.store;

import com.resolvex.common.json.Db;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class UserStore {

    public record User(UUID id, String fullName, String email, String passwordHash, String avatarUrl,
                       boolean emailVerified, String status) {
    }

    private final JdbcClient jdbc;

    public UserStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(User user) {
        jdbc.sql("""
                        insert into users (id, full_name, email, password_hash, avatar_url, email_verified, status)
                        values (?, ?, ?, ?, ?, ?, ?)""")
                .params(user.id(), user.fullName(), user.email(), user.passwordHash(), user.avatarUrl(),
                        user.emailVerified(), user.status())
                .update();
    }

    public Optional<User> find(UUID id) {
        return jdbc.sql("select * from users where id = ?").param(id).query(UserStore::map).optional();
    }

    public Optional<User> findByEmail(String email) {
        return jdbc.sql("select * from users where lower(email) = lower(?)").param(email)
                .query(UserStore::map).optional();
    }

    public void touchLogin(UUID id) {
        jdbc.sql("update users set last_login_at = now() where id = ?").param(id).update();
    }

    static User map(ResultSet rs, int row) throws SQLException {
        return new User(Db.uuid(rs, "id"), rs.getString("full_name"), rs.getString("email"),
                rs.getString("password_hash"), rs.getString("avatar_url"), rs.getBoolean("email_verified"),
                rs.getString("status"));
    }
}

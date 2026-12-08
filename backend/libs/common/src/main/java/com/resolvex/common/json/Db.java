package com.resolvex.common.json;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Small JDBC helpers for the types PostgreSQL's driver does not bind/read natively. */
public final class Db {

    private Db() {
    }

    /** pgjdbc cannot bind {@link Instant}; bind as {@code timestamptz} via OffsetDateTime. */
    public static OffsetDateTime ts(Instant instant) {
        return instant == null ? null : instant.atOffset(ZoneOffset.UTC);
    }

    public static Instant instant(ResultSet rs, String column) throws SQLException {
        OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }

    public static UUID uuid(ResultSet rs, String column) throws SQLException {
        return rs.getObject(column, UUID.class);
    }

    public static Map<String, Object> jsonMap(ResultSet rs, String column) throws SQLException {
        return Json.readMap(rs.getString(column));
    }

    public static List<String> jsonList(ResultSet rs, String column) throws SQLException {
        return Json.readStringList(rs.getString(column));
    }

    public static Integer intOrNull(ResultSet rs, String column) throws SQLException {
        int value = rs.getInt(column);
        return rs.wasNull() ? null : value;
    }

    public static String json(Object value) {
        return Json.write(value);
    }

    /** Escapes LIKE wildcards in user-provided search text. */
    public static String likePattern(String query) {
        return "%" + query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
    }
}

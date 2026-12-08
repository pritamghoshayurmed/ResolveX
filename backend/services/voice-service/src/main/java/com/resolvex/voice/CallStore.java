package com.resolvex.voice;

import com.resolvex.common.json.Db;
import com.resolvex.voice.Dtos.CallDto;
import com.resolvex.voice.Dtos.PhoneNumberDto;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class CallStore {

    public record CallRow(CallDto call, UUID agentVersionId, Instant answeredAt, List<Map<String, Object>> transcript,
                          String recordingUrl) {
    }

    private final JdbcClient jdbc;

    public CallStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(UUID id, UUID orgId, UUID agentId, UUID agentVersionId, String direction, String status,
                       String from, String to, String room, UUID createdBy) {
        jdbc.sql("""
                        insert into calls (id, org_id, agent_id, agent_version_id, direction, status, from_number,
                                           to_number, livekit_room, created_by)
                        values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""")
                .params(id, orgId, agentId, agentVersionId, direction, status, from, to, room, createdBy).update();
    }

    public Optional<CallRow> find(UUID orgId, UUID id) {
        return jdbc.sql("select * from calls where org_id = ? and id = ?").params(orgId, id)
                .query(CallStore::mapRow).optional();
    }

    public Optional<CallRow> findById(UUID id) {
        return jdbc.sql("select * from calls where id = ?").param(id).query(CallStore::mapRow).optional();
    }

    public Optional<CallRow> findByRoom(String room) {
        return jdbc.sql("select * from calls where livekit_room = ?").param(room).query(CallStore::mapRow).optional();
    }

    public Optional<CallRow> lock(UUID id) {
        return jdbc.sql("select * from calls where id = ? for update").param(id).query(CallStore::mapRow).optional();
    }

    public List<CallDto> list(UUID orgId, int limit) {
        return jdbc.sql("select * from calls where org_id = ? order by started_at desc limit ?").params(orgId, limit)
                .query((rs, i) -> map(rs)).list();
    }

    public void setStatus(UUID id, String status) {
        jdbc.sql("update calls set status = ? where id = ?").params(status, id).update();
    }

    public void answered(UUID id) {
        jdbc.sql("""
                        update calls set status = 'in_progress', answered_at = coalesce(answered_at, now())
                        where id = ? and ended_at is null""")
                .param(id).update();
    }

    public void setSipParticipant(UUID id, String participantId) {
        jdbc.sql("update calls set sip_participant_id = ?, status = 'ringing' where id = ?").params(participantId, id).update();
    }

    public void appendTranscript(UUID id, Map<String, Object> entry) {
        jdbc.sql("update calls set transcript = transcript || jsonb_build_array(?::jsonb) where id = ?")
                .params(Db.json(entry), id).update();
    }

    public void setRecording(UUID id, String url) {
        jdbc.sql("update calls set recording_url = ? where id = ?").params(url, id).update();
    }

    /** @return true if this call ended now (false when it had already ended). */
    public boolean end(UUID id, String status, String disposition, String summary) {
        return jdbc.sql("""
                        update calls set status = ?, disposition = coalesce(?, disposition),
                          summary = coalesce(?, summary), ended_at = now(),
                          duration_sec = greatest(0, extract(epoch from now() - coalesce(answered_at, started_at))::int)
                        where id = ? and ended_at is null""")
                .params(status, disposition, summary, id).update() == 1;
    }

    public void updateSummary(UUID id, String disposition, String summary) {
        jdbc.sql("update calls set disposition = coalesce(?, disposition), summary = coalesce(?, summary) where id = ?")
                .params(disposition, summary, id).update();
    }

    // ---- phone numbers

    public Optional<PhoneNumberDto> number(String e164) {
        return jdbc.sql("select * from phone_numbers where e164 = ?").param(e164).query(CallStore::mapNumber).optional();
    }

    public Optional<UUID> numberOrg(String e164) {
        return jdbc.sql("select org_id from phone_numbers where e164 = ?").param(e164).query(UUID.class).optional();
    }

    public List<PhoneNumberDto> numbers(UUID orgId) {
        return jdbc.sql("select * from phone_numbers where org_id = ? order by created_at").param(orgId)
                .query(CallStore::mapNumber).list();
    }

    public boolean insertNumber(UUID id, UUID orgId, String e164, UUID agentId, String label) {
        return jdbc.sql("""
                        insert into phone_numbers (id, org_id, e164, agent_id, label) values (?, ?, ?, ?, ?)
                        on conflict (e164) do nothing""")
                .params(id, orgId, e164, agentId, label).update() == 1;
    }

    public int deleteNumber(UUID orgId, UUID id) {
        return jdbc.sql("delete from phone_numbers where org_id = ? and id = ?").params(orgId, id).update();
    }

    static CallRow mapRow(ResultSet rs, int i) throws SQLException {
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> transcript = (List<Map<String, Object>>) (List<?>) com.resolvex.common.json.Json.MAPPER
                .readValue(rs.getString("transcript"), List.class);
        return new CallRow(map(rs), Db.uuid(rs, "agent_version_id"), Db.instant(rs, "answered_at"), transcript,
                rs.getString("recording_url"));
    }

    static CallDto map(ResultSet rs) throws SQLException {
        return new CallDto(Db.uuid(rs, "id"), Db.uuid(rs, "org_id"), Db.uuid(rs, "conversation_id"),
                Db.uuid(rs, "agent_id"), rs.getString("direction"), rs.getString("status"), rs.getString("from_number"),
                rs.getString("to_number"), rs.getString("livekit_room"), Db.instant(rs, "started_at"),
                Db.instant(rs, "ended_at"), rs.getInt("duration_sec"), rs.getString("disposition"),
                rs.getString("summary"));
    }

    static PhoneNumberDto mapNumber(ResultSet rs, int i) throws SQLException {
        return new PhoneNumberDto(Db.uuid(rs, "id"), rs.getString("e164"), Db.uuid(rs, "agent_id"),
                rs.getString("label"), Db.instant(rs, "created_at"));
    }
}

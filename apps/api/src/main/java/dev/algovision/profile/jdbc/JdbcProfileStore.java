package dev.algovision.profile.jdbc;

import dev.algovision.platform.jdbc.SqlFiles;
import dev.algovision.profile.core.ProfileStore;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class JdbcProfileStore implements ProfileStore {

    private final JdbcClient jdbc;
    private final String find = SqlFiles.load("profile", "find-profile");
    private final String save = SqlFiles.load("profile", "save-profile");
    private final String updateName = SqlFiles.load("profile", "update-name");
    private final String listShares = SqlFiles.load("profile", "list-shares");
    private final String upsertShare = SqlFiles.load("profile", "upsert-share");
    private final String deleteShare = SqlFiles.load("profile", "delete-share");
    private final String findPublic = SqlFiles.load("profile", "find-public-share");
    private final String journeyFinished = SqlFiles.load("profile", "journey-finished");
    private final String countCompleted = SqlFiles.load("profile", "count-completed");

    public JdbcProfileStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Profile> find(UUID userId) {
        return jdbc.sql(find).param("userId", userId).query(JdbcProfileStore::profile).optional();
    }

    @Override
    @Transactional
    public void save(UUID userId, Profile p) {
        jdbc.sql(save).param("userId", userId)
                .param("education", p.educationLevel(), Types.VARCHAR)
                .param("college", p.college(), Types.VARCHAR)
                .param("branch", p.branch(), Types.VARCHAR)
                .param("dob", p.dateOfBirth() == null ? null : java.sql.Date.valueOf(p.dateOfBirth()), Types.DATE)
                .param("gradYear", p.graduationYear(), Types.INTEGER)
                .param("scoreKind", p.scoreKind(), Types.VARCHAR)
                .param("score", p.score(), Types.NUMERIC)
                .param("termsVersion", p.termsVersion(), Types.VARCHAR)
                .param("termsAt", p.termsAcceptedAt() == null ? null : OffsetDateTime.ofInstant(p.termsAcceptedAt(), ZoneOffset.UTC), Types.TIMESTAMP_WITH_TIMEZONE)
                .update();
    }

    @Override
    public void updateFullName(UUID userId, String fullName) {
        jdbc.sql(updateName).param("userId", userId).param("name", fullName).update();
    }

    @Override
    @Transactional(readOnly = true)
    public List<Share> shares(UUID userId) {
        return jdbc.sql(listShares).param("userId", userId).query((rs, n) -> new Share(
                rs.getString("token"), rs.getString("kind"), rs.getString("ref"), rs.getString("title"),
                lines(rs.getString("details")), rs.getObject("completed_on", LocalDate.class), rs.getBoolean("show_name"))).list();
    }

    @Override
    @Transactional
    public String upsertShare(UUID userId, Share s) {
        return jdbc.sql(upsertShare).param("userId", userId).param("token", s.token()).param("kind", s.kind()).param("ref", s.ref())
                .param("title", s.title()).param("details", String.join("\n", s.details()))
                .param("completedOn", java.sql.Date.valueOf(s.completedOn()), Types.DATE).param("showName", s.showName())
                .query(String.class).single();
    }

    @Override
    @Transactional
    public boolean deleteShare(UUID userId, String token) {
        return !jdbc.sql(deleteShare).param("userId", userId).param("token", token).query(String.class).list().isEmpty();
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<PublicShare> findPublic(String token) {
        return jdbc.sql(findPublic).param("token", token).query((rs, n) -> new PublicShare(
                rs.getString("kind"), rs.getString("title"), lines(rs.getString("details")),
                rs.getObject("completed_on", LocalDate.class), rs.getString("name"))).optional();
    }

    @Override
    @Transactional(readOnly = true)
    public boolean journeyFinished(UUID userId) {
        return !jdbc.sql(journeyFinished).param("userId", userId).query((rs, n) -> 1).list().isEmpty();
    }

    @Override
    @Transactional(readOnly = true)
    public int completedCount(UUID userId, List<String> slugs) {
        if (slugs.isEmpty()) {
            return 0;
        }
        return jdbc.sql(countCompleted).param("userId", userId).param("slugs", slugs).query(Long.class).single().intValue();
    }

    private static List<String> lines(String text) {
        return text == null || text.isBlank() ? List.of() : Arrays.asList(text.split("\n"));
    }

    private static Profile profile(ResultSet rs, int n) throws SQLException {
        int year = rs.getInt("graduation_year");
        Integer graduation = rs.wasNull() ? null : year;
        BigDecimal score = rs.getBigDecimal("score");
        OffsetDateTime terms = rs.getObject("terms_accepted_at", OffsetDateTime.class);
        Instant termsAt = terms == null ? null : terms.toInstant();
        return new Profile(
                rs.getString("education_level"), rs.getString("college"), rs.getString("branch"),
                rs.getObject("date_of_birth", LocalDate.class), graduation, rs.getString("score_kind"), score,
                rs.getString("terms_version"), termsAt);
    }
}

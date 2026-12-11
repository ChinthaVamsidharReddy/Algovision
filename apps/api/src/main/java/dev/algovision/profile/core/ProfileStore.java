package dev.algovision.profile.core;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Persistence for learner profiles and public certificate shares. */
public interface ProfileStore {

    record Profile(
            String educationLevel, String college, String branch, LocalDate dateOfBirth, Integer graduationYear,
            String scoreKind, BigDecimal score, String termsVersion, Instant termsAcceptedAt) {
        public static final Profile EMPTY = new Profile(null, null, null, null, null, null, null, null, null);
    }

    /** A published certificate. {@code details} are short lines of text shown on the public page. */
    record Share(String token, String kind, String ref, String title, List<String> details, LocalDate completedOn, boolean showName) {}

    /** What a visitor sees: never an email, birth date or college; the name only when the learner chose to show it. */
    record PublicShare(String kind, String title, List<String> details, LocalDate completedOn, String name) {}

    Optional<Profile> find(UUID userId);

    void save(UUID userId, Profile profile);

    void updateFullName(UUID userId, String fullName);

    List<Share> shares(UUID userId);

    /** Creates the share, or updates the existing one for the same (user, kind, ref) keeping its token. Returns the token in use. */
    String upsertShare(UUID userId, Share share);

    /** @return false when the user has no such share */
    boolean deleteShare(UUID userId, String token);

    Optional<PublicShare> findPublic(String token);

    boolean journeyFinished(UUID userId);

    /** How many of these algorithm slugs the user has completed (published algorithms only). */
    int completedCount(UUID userId, List<String> slugs);
}

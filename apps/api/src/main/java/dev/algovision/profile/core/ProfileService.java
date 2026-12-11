package dev.algovision.profile.core;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/** The learner's optional profile. Everything is optional except that terms must be accepted once. */
public final class ProfileService {

    public static final String TERMS_VERSION = "2026-12";
    public static final int MIN_AGE = 13;

    private static final Set<String> LEVELS = Set.of("HIGH_SCHOOL", "DIPLOMA", "BACHELORS", "MASTERS", "PHD", "OTHER");
    private static final Pattern CONTROL = Pattern.compile("\\p{Cntrl}");

    /** What the client may send. Strings are trimmed; blank means "not given". */
    public record Input(
            String fullName, String educationLevel, String college, String branch, String dateOfBirth,
            Integer graduationYear, String scoreKind, BigDecimal score, Boolean acceptedTerms) {}

    private final ProfileStore store;
    private final Clock clock;

    public ProfileService(ProfileStore store, Clock clock) {
        this.store = store;
        this.clock = clock;
    }

    public ProfileStore.Profile get(UUID userId) {
        return store.find(userId).orElse(ProfileStore.Profile.EMPTY);
    }

    /** Replaces the profile fields (a missing field clears it). Terms acceptance, once given, is kept. */
    public ProfileStore.Profile save(UUID userId, Input in) {
        Map<String, String> errors = new LinkedHashMap<>();
        String name = text(in.fullName());
        if (in.fullName() != null && (name == null || name.length() > 120 || CONTROL.matcher(name).find())) {
            errors.put("fullName", "Enter your name (up to 120 characters).");
        }
        String level = text(in.educationLevel());
        if (level != null && !LEVELS.contains(level)) {
            errors.put("educationLevel", "Choose one of the listed levels.");
        }
        String college = limited(in.college(), 120, "college", "College name", errors);
        String branch = limited(in.branch(), 80, "branch", "Branch", errors);
        LocalDate dob = dob(in.dateOfBirth(), errors);
        Integer year = in.graduationYear();
        int thisYear = LocalDate.now(clock).getYear();
        if (year != null && (year < 1980 || year > thisYear + 8)) {
            errors.put("graduationYear", "Enter a year between 1980 and " + (thisYear + 8) + ".");
        }
        String kind = text(in.scoreKind());
        BigDecimal score = in.score();
        if (kind == null && score != null || kind != null && score == null) {
            errors.put("score", "Give both the kind (CGPA or percentage) and the score, or neither.");
        } else if (kind != null) {
            if (!kind.equals("CGPA") && !kind.equals("PERCENTAGE")) {
                errors.put("scoreKind", "Choose CGPA or percentage.");
            } else {
                BigDecimal max = kind.equals("CGPA") ? BigDecimal.TEN : BigDecimal.valueOf(100);
                if (score.signum() < 0 || score.compareTo(max) > 0) {
                    errors.put("score", kind.equals("CGPA") ? "CGPA must be between 0 and 10." : "Percentage must be between 0 and 100.");
                } else {
                    score = score.setScale(2, RoundingMode.HALF_UP);
                }
            }
        }
        ProfileStore.Profile old = get(userId);
        boolean accepts = Boolean.TRUE.equals(in.acceptedTerms());
        if (old.termsAcceptedAt() == null && !accepts && in.acceptedTerms() != null) {
            errors.put("acceptedTerms", "Please accept the terms to continue.");
        }
        if (!errors.isEmpty()) {
            throw new ProfileException(ProfileException.Code.INVALID_INPUT, "Please fix the highlighted fields.", errors);
        }
        boolean keep = old.termsAcceptedAt() != null;
        ProfileStore.Profile saved = new ProfileStore.Profile(
                level, college, branch, dob, year, kind, score,
                keep ? old.termsVersion() : accepts ? TERMS_VERSION : null,
                keep ? old.termsAcceptedAt() : accepts ? clock.instant() : null);
        if (name != null) {
            store.updateFullName(userId, name);
        }
        store.save(userId, saved);
        return saved;
    }

    private static String text(String s) {
        if (s == null) {
            return null;
        }
        String t = s.strip().replaceAll("\\s+", " ");
        return t.isEmpty() ? null : t;
    }

    private static String limited(String raw, int max, String field, String label, Map<String, String> errors) {
        String t = text(raw);
        if (t != null && (t.length() > max || CONTROL.matcher(t).find())) {
            errors.put(field, label + " can be up to " + max + " characters.");
            return null;
        }
        return t;
    }

    private LocalDate dob(String raw, Map<String, String> errors) {
        String t = text(raw);
        if (t == null) {
            return null;
        }
        try {
            LocalDate d = LocalDate.parse(t);
            LocalDate today = LocalDate.now(clock);
            if (d.isBefore(LocalDate.of(1940, 1, 1)) || d.isAfter(today.minusYears(MIN_AGE))) {
                errors.put("dateOfBirth", "You must be at least " + MIN_AGE + " years old to use AlgoMigo.");
                return null;
            }
            return d;
        } catch (DateTimeParseException e) {
            errors.put("dateOfBirth", "Enter a date like 2003-05-21.");
            return null;
        }
    }
}

package dev.algovision.profile.core;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.regex.Pattern;

/**
 * Public links for certificates. The learner publishes a short record (title, a few lines, the date); the server
 * checks it against what it knows, and a visitor sees only that record, plus the name when the learner chose to.
 */
public final class CertificateShareService {

    public static final String JOURNEY_REF = "story-journey";
    public static final int MAX_STEPS = 200;

    private static final Pattern TOKEN = Pattern.compile("^[A-Za-z0-9_-]{22}$");
    private static final Pattern REF = Pattern.compile("^[a-z0-9][a-z0-9-]{0,79}$");
    private static final Pattern SLUG = Pattern.compile("^[a-z][a-z0-9-]{0,99}$");
    private static final Pattern CONTROL = Pattern.compile("\\p{Cntrl}");

    public record Request(String kind, String ref, String title, List<String> details, String completedOn, Boolean showName, List<String> steps) {}

    private final ProfileStore store;
    private final Clock clock;
    private final Supplier<String> tokens;

    public CertificateShareService(ProfileStore store, Clock clock) {
        this(store, clock, CertificateShareService::randomToken);
    }

    public CertificateShareService(ProfileStore store, Clock clock, Supplier<String> tokens) {
        this.store = store;
        this.clock = clock;
        this.tokens = tokens;
    }

    /** 128 random bits, URL-safe, 22 characters. */
    static String randomToken() {
        byte[] bytes = new byte[16];
        new SecureRandom().nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public List<ProfileStore.Share> list(UUID userId) {
        return store.shares(userId);
    }

    public ProfileStore.Share publish(UUID userId, Request in) {
        String kind = in.kind();
        if (!"JOURNEY".equals(kind) && !"PATH".equals(kind)) {
            throw invalid("kind must be JOURNEY or PATH.");
        }
        String ref = "JOURNEY".equals(kind) ? JOURNEY_REF : in.ref();
        if (ref == null || !REF.matcher(ref).matches()) {
            throw invalid("Unknown certificate.");
        }
        String title = clean(in.title(), 120);
        if (title == null) {
            throw invalid("A title is required (up to 120 characters).");
        }
        List<String> details = new ArrayList<>();
        for (String line : in.details() == null ? List.<String>of() : in.details()) {
            String c = clean(line, 90);
            if (c == null) {
                throw invalid("Each detail line must be 1 to 90 characters.");
            }
            details.add(c);
        }
        if (details.size() > 3) {
            throw invalid("At most 3 detail lines.");
        }
        LocalDate day = day(in.completedOn());
        if ("JOURNEY".equals(kind)) {
            if (!store.journeyFinished(userId)) {
                throw notEarned();
            }
        } else {
            Set<String> steps = new LinkedHashSet<>();
            for (String s : in.steps() == null ? List.<String>of() : in.steps()) {
                if (s == null || !SLUG.matcher(s).matches()) {
                    throw invalid("Unknown algorithm in the path.");
                }
                steps.add(s);
            }
            if (steps.isEmpty() || steps.size() > MAX_STEPS) {
                throw invalid("A path needs between 1 and " + MAX_STEPS + " algorithms.");
            }
            if (store.completedCount(userId, List.copyOf(steps)) != steps.size()) {
                throw notEarned();
            }
        }
        ProfileStore.Share draft = new ProfileStore.Share(tokens.get(), kind, ref, title, List.copyOf(details), day, Boolean.TRUE.equals(in.showName()));
        String token = store.upsertShare(userId, draft);
        return new ProfileStore.Share(token, kind, ref, title, draft.details(), day, draft.showName());
    }

    public void revoke(UUID userId, String token) {
        if (token == null || !TOKEN.matcher(token).matches() || !store.deleteShare(userId, token)) {
            throw notFound();
        }
    }

    public ProfileStore.PublicShare publicView(String token) {
        if (token == null || !TOKEN.matcher(token).matches()) {
            throw notFound();
        }
        return store.findPublic(token).orElseThrow(CertificateShareService::notFound);
    }

    private LocalDate day(String text) {
        try {
            LocalDate d = LocalDate.parse(text == null ? "" : text.strip());
            if (d.isBefore(LocalDate.of(2020, 1, 1)) || d.isAfter(LocalDate.now(clock).plusDays(1))) {
                throw invalid("completedOn is out of range.");
            }
            return d;
        } catch (DateTimeParseException e) {
            throw invalid("completedOn must be a date like 2026-01-31.");
        }
    }

    private static String clean(String s, int max) {
        if (s == null) {
            return null;
        }
        String t = s.strip().replaceAll("\\s+", " ");
        return t.isEmpty() || t.length() > max || CONTROL.matcher(t).find() ? null : t;
    }

    private static ProfileException invalid(String m) {
        return new ProfileException(ProfileException.Code.INVALID_INPUT, m);
    }

    private static ProfileException notEarned() {
        return new ProfileException(ProfileException.Code.NOT_EARNED, "This certificate has not been earned on your account yet.");
    }

    private static ProfileException notFound() {
        return new ProfileException(ProfileException.Code.NOT_FOUND, "That certificate link does not exist.");
    }
}

package dev.algovision.learning.core;

import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/** Progress, bookmarks and preferences. Validates input, then delegates; the store enforces idempotency. */
public final class LearningService {

    private static final Pattern SLUG = Pattern.compile("^[a-z][a-z0-9-]{0,99}$");
    private static final Pattern CHAPTER = Pattern.compile("^[A-Za-z0-9][A-Za-z0-9 ,&'()/+.-]{0,79}$");
    private static final LocalDate EARLIEST_FINISH = LocalDate.of(2020, 1, 1);
    public static final int MAX_STORIES = 500;
    public static final int MAX_CHAPTERS = 100;
    private static final Set<String> THEMES = Set.of("system", "light", "dark");
    private static final Set<Double> SPEEDS = Set.of(0.5, 1.0, 1.5, 2.0);

    public static final LearningStore.Preferences DEFAULT_PREFERENCES = new LearningStore.Preferences(null, "system", 1.0);

    private final LearningStore store;
    private final Clock clock;

    public LearningService(LearningStore store, Clock clock) {
        this.store = store;
        this.clock = clock;
    }

    public void recordView(UUID userId, String slug, String language) {
        String lang = language(language);
        if (!store.recordView(userId, slug(slug), lang, clock.instant())) {
            throw notFound();
        }
        store.logActivity(userId, "VIEWED", slug, clock.instant());
    }

    public void complete(UUID userId, String slug, String language) {
        String lang = language(language);
        if (!store.markCompleted(userId, slug(slug), lang, clock.instant())) {
            throw notFound();
        }
        store.logActivity(userId, "COMPLETED", slug, clock.instant());
    }

    public List<LearningStore.Progress> progress(UUID userId) {
        return store.progress(userId);
    }

    public void addBookmark(UUID userId, String slug) {
        if (!store.addBookmark(userId, slug(slug))) {
            throw notFound();
        }
        store.logActivity(userId, "BOOKMARKED", slug, clock.instant());
    }

    public void removeBookmark(UUID userId, String slug) {
        store.removeBookmark(userId, slug(slug));
    }

    public List<LearningStore.Bookmark> bookmarks(UUID userId) {
        return store.bookmarks(userId);
    }

    public LearningStore.Preferences preferences(UUID userId) {
        return store.preferences(userId).orElse(DEFAULT_PREFERENCES);
    }

    public LearningStore.Preferences savePreferences(UUID userId, String language, String theme, Double speed) {
        String lang = language(language);
        if (theme == null || !THEMES.contains(theme)) {
            throw invalid("theme must be one of system, light, dark");
        }
        if (speed == null || !SPEEDS.contains(speed)) {
            throw invalid("playbackSpeed must be one of 0.5, 1.0, 1.5, 2.0");
        }
        LearningStore.Preferences saved = new LearningStore.Preferences(lang, theme, speed);
        store.savePreferences(userId, saved);
        return saved;
    }

    /** The merged story progress that is stored for this learner. */
    public record StoryView(List<String> watched, List<String> chaptersPassed, String finishedOn) {}

    public StoryView storyProgress(UUID userId) {
        return view(store.storyProgress(userId));
    }

    /**
     * Union merge: stories and chapters are added, never removed; the earliest finish day wins. Everything is
     * validated before anything is written, so a bad request changes nothing.
     */
    public StoryView mergeStoryProgress(UUID userId, List<String> watched, List<String> chaptersPassed, String finishedOn) {
        Set<String> stories = new LinkedHashSet<>();
        for (String id : watched == null ? List.<String>of() : watched) {
            if (id == null || !SLUG.matcher(id).matches()) {
                throw invalid("Unknown story id.");
            }
            stories.add(id);
        }
        Set<String> chapters = new LinkedHashSet<>();
        for (String name : chaptersPassed == null ? List.<String>of() : chaptersPassed) {
            if (name == null || !CHAPTER.matcher(name).matches()) {
                throw invalid("Unknown chapter name.");
            }
            chapters.add(name);
        }
        if (stories.size() > MAX_STORIES || chapters.size() > MAX_CHAPTERS) {
            throw invalid("Too many entries.");
        }
        String day = finishedOn == null || finishedOn.isBlank() ? null : day(finishedOn);

        List<LearningStore.StoryProgress> have = store.storyProgress(userId);
        Set<String> known = new LinkedHashSet<>();
        String currentFinish = null;
        for (LearningStore.StoryProgress f : have) {
            known.add(f.kind() + "/" + f.item());
            if (f.kind().equals("JOURNEY_FINISHED") && (currentFinish == null || f.item().compareTo(currentFinish) < 0)) {
                currentFinish = f.item();
            }
        }
        List<LearningStore.StoryProgress> add = new ArrayList<>();
        stories.forEach(id -> add.add(new LearningStore.StoryProgress("WATCHED", id)));
        chapters.forEach(name -> add.add(new LearningStore.StoryProgress("CHAPTER_PASSED", name)));
        if (day != null && (currentFinish == null || day.compareTo(currentFinish) < 0)) {
            // Keep a single finish row: the earliest day. A later row from an older sync is simply ignored on read.
            add.add(new LearningStore.StoryProgress("JOURNEY_FINISHED", day));
        }
        add.removeIf(f -> known.contains(f.kind() + "/" + f.item()));
        if (!add.isEmpty()) {
            if (known.stream().filter(k -> k.startsWith("WATCHED/")).count() + add.stream().filter(f -> f.kind().equals("WATCHED")).count() > MAX_STORIES
                    || known.stream().filter(k -> k.startsWith("CHAPTER_PASSED/")).count() + add.stream().filter(f -> f.kind().equals("CHAPTER_PASSED")).count() > MAX_CHAPTERS) {
                throw invalid("Too many entries.");
            }
            store.addStoryProgress(userId, add);
        }
        List<LearningStore.StoryProgress> all = new ArrayList<>(have);
        all.addAll(add);
        return view(all);
    }

    private static StoryView view(List<LearningStore.StoryProgress> facts) {
        Set<String> watched = new LinkedHashSet<>();
        Set<String> chapters = new LinkedHashSet<>();
        String finish = null;
        for (LearningStore.StoryProgress f : facts) {
            switch (f.kind()) {
                case "WATCHED" -> watched.add(f.item());
                case "CHAPTER_PASSED" -> chapters.add(f.item());
                case "JOURNEY_FINISHED" -> {
                    if (finish == null || f.item().compareTo(finish) < 0) {
                        finish = f.item();
                    }
                }
                default -> { }
            }
        }
        return new StoryView(List.copyOf(watched), List.copyOf(chapters), finish);
    }

    private String day(String text) {
        try {
            LocalDate d = LocalDate.parse(text);
            if (d.isBefore(EARLIEST_FINISH) || d.isAfter(LocalDate.now(clock).plusDays(1))) {
                throw invalid("finishedOn is out of range.");
            }
            return d.toString();
        } catch (DateTimeParseException e) {
            throw invalid("finishedOn must be a date like 2026-01-31.");
        }
    }

    /** Null or blank means "no language"; anything else must be an enabled language code. */
    private String language(String language) {
        if (language == null || language.isBlank()) {
            return null;
        }
        if (!store.enabledLanguages().contains(language)) {
            throw invalid("Unknown language \"" + (language.length() > 20 ? language.substring(0, 20) : language) + "\".");
        }
        return language;
    }

    private static String slug(String slug) {
        if (slug == null || !SLUG.matcher(slug).matches()) {
            throw notFound();
        }
        return slug;
    }

    private static LearningException notFound() {
        return new LearningException(LearningException.Code.ALGORITHM_NOT_FOUND, "That algorithm does not exist.");
    }

    private static LearningException invalid(String message) {
        return new LearningException(LearningException.Code.INVALID_INPUT, message);
    }
}

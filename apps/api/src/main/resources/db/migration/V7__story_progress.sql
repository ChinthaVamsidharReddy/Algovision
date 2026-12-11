-- Story progress synced across devices. One row per fact; the sync is a union merge, so rows are only ever added.
--   WATCHED          item = story id (algorithm slug)
--   CHAPTER_PASSED   item = chapter name
--   JOURNEY_FINISHED item = the finish day (yyyy-MM-dd); the earliest day wins
CREATE TABLE story_progress (
    user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    kind       text        NOT NULL CHECK (kind IN ('WATCHED', 'CHAPTER_PASSED', 'JOURNEY_FINISHED')),
    item       text        NOT NULL CHECK (char_length(item) BETWEEN 1 AND 100),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, kind, item)
);

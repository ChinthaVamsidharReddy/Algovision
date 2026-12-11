-- Optional learner profile (collected at sign-up, editable later) and public certificate links.
CREATE TABLE user_profiles (
    user_id           uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    education_level   text CHECK (education_level IN ('HIGH_SCHOOL', 'DIPLOMA', 'BACHELORS', 'MASTERS', 'PHD', 'OTHER')),
    college           text CHECK (char_length(college) BETWEEN 1 AND 120),
    branch            text CHECK (char_length(branch) BETWEEN 1 AND 80),
    date_of_birth     date,
    graduation_year   smallint CHECK (graduation_year BETWEEN 1980 AND 2100),
    score_kind        text CHECK (score_kind IN ('CGPA', 'PERCENTAGE')),
    score             numeric(5, 2) CHECK (score >= 0 AND score <= 100),
    terms_version     text,
    terms_accepted_at timestamptz,
    updated_at        timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT ck_user_profiles_score_pair CHECK ((score_kind IS NULL) = (score IS NULL)),
    CONSTRAINT ck_user_profiles_cgpa CHECK (score_kind IS DISTINCT FROM 'CGPA' OR score <= 10)
);
CREATE TRIGGER trg_user_profiles_updated BEFORE UPDATE ON user_profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- A learner-published certificate. The token is the only thing in the public URL; deleting the row ends the link.
-- The learner's name is joined from users at read time, and only when show_name is true.
CREATE TABLE certificate_shares (
    token        text PRIMARY KEY CHECK (token ~ '^[A-Za-z0-9_-]{22}$'),
    user_id      uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    kind         text        NOT NULL CHECK (kind IN ('JOURNEY', 'PATH')),
    ref          text        NOT NULL CHECK (char_length(ref) BETWEEN 1 AND 80),
    title        text        NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
    details      text        NOT NULL DEFAULT '' CHECK (char_length(details) <= 300),
    completed_on date        NOT NULL,
    show_name    boolean     NOT NULL DEFAULT false,
    created_at   timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_certificate_shares UNIQUE (user_id, kind, ref)
);
CREATE INDEX ix_certificate_shares_user ON certificate_shares (user_id, created_at DESC);

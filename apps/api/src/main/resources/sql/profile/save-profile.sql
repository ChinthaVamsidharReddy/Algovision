INSERT INTO user_profiles (user_id, education_level, college, branch, date_of_birth, graduation_year, score_kind, score, terms_version, terms_accepted_at)
VALUES (CAST(:userId AS uuid), :education, :college, :branch, :dob, :gradYear, :scoreKind, :score, :termsVersion, :termsAt)
ON CONFLICT (user_id) DO UPDATE SET
    education_level = EXCLUDED.education_level, college = EXCLUDED.college, branch = EXCLUDED.branch,
    date_of_birth = EXCLUDED.date_of_birth, graduation_year = EXCLUDED.graduation_year,
    score_kind = EXCLUDED.score_kind, score = EXCLUDED.score,
    terms_version = EXCLUDED.terms_version, terms_accepted_at = EXCLUDED.terms_accepted_at

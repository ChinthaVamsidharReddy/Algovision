SELECT education_level, college, branch, date_of_birth, graduation_year, score_kind, score, terms_version, terms_accepted_at
FROM user_profiles WHERE user_id = CAST(:userId AS uuid)

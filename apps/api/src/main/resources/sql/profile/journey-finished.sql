SELECT 1 FROM story_progress WHERE user_id = CAST(:userId AS uuid) AND kind = 'JOURNEY_FINISHED' LIMIT 1

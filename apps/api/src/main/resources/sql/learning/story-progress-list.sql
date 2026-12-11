SELECT kind, item
FROM story_progress
WHERE user_id = CAST(:userId AS uuid)
ORDER BY kind, item;

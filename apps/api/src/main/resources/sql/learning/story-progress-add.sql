INSERT INTO story_progress (user_id, kind, item)
VALUES (CAST(:userId AS uuid), :kind, :item)
ON CONFLICT (user_id, kind, item) DO NOTHING

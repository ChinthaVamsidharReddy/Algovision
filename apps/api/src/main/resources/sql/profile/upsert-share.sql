INSERT INTO certificate_shares (token, user_id, kind, ref, title, details, completed_on, show_name)
VALUES (:token, CAST(:userId AS uuid), :kind, :ref, :title, :details, :completedOn, :showName)
ON CONFLICT (user_id, kind, ref) DO UPDATE SET
    title = EXCLUDED.title, details = EXCLUDED.details, completed_on = EXCLUDED.completed_on, show_name = EXCLUDED.show_name
RETURNING token

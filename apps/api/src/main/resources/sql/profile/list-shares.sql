SELECT token, kind, ref, title, details, completed_on, show_name
FROM certificate_shares WHERE user_id = CAST(:userId AS uuid) ORDER BY created_at DESC, token

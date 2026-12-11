DELETE FROM certificate_shares WHERE token = :token AND user_id = CAST(:userId AS uuid) RETURNING token

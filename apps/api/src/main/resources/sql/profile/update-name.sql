UPDATE users SET full_name = :name WHERE id = CAST(:userId AS uuid)

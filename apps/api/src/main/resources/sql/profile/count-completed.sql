SELECT count(*) FROM user_progress p JOIN algorithms a ON a.id = p.algorithm_id
WHERE p.user_id = CAST(:userId AS uuid) AND p.status = 'COMPLETED' AND a.status = 'PUBLISHED' AND a.slug IN (:slugs)

SELECT s.kind, s.title, s.details, s.completed_on, CASE WHEN s.show_name THEN u.full_name END AS name
FROM certificate_shares s JOIN users u ON u.id = s.user_id
WHERE s.token = :token AND u.status = 'ACTIVE'

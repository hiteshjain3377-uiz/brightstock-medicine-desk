INSERT INTO super_admin_settings (access_code, password, registration_fee, ticket_link_enabled, ticket_link_password)
VALUES ('BDRHQ217', 'BDRHQ217', 0, true, 'BDRHQ217')
ON CONFLICT DO NOTHING;
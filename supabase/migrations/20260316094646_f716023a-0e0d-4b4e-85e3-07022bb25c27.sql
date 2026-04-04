INSERT INTO super_admin_settings (access_code, password, registration_fee, ticket_link_enabled, ticket_link_password)
VALUES ('admin123', 'admin123', 0, false, null)
ON CONFLICT DO NOTHING;
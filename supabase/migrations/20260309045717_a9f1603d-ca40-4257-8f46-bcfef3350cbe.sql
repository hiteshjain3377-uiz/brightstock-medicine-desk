INSERT INTO super_admin_settings (access_code, password, registration_fee)
VALUES ('SUPERADMIN2024', 'SUPERADMIN2024', 789)
ON CONFLICT DO NOTHING;
-- SQLite v2 -> v3 layout reference ONLY; Rust core executes this upgrade safely.
-- Do not run in PostgreSQL. Do not run manually on a live pharmacy file.
-- The Rust core first copies the legacy file and takes a pre-upgrade backup.
BEGIN IMMEDIATE;
DROP INDEX IF EXISTS medico_documents_store;
ALTER TABLE medico_identity RENAME TO medicolocal_identity;
ALTER TABLE medico_documents RENAME TO medicolocal_documents;
ALTER TABLE medico_requests RENAME TO medicolocal_requests;
ALTER TABLE medico_migrations RENAME TO medicolocal_migrations;
ALTER TABLE medico_module_versions RENAME TO medicolocal_module_versions;
ALTER TABLE medico_sequences RENAME TO medicolocal_sequences;
CREATE INDEX IF NOT EXISTS medicolocal_documents_store
ON medicolocal_documents(collection,json_extract(payload,'$.store_id'));
INSERT OR IGNORE INTO medicolocal_migrations VALUES(3,strftime('%s','now'));
PRAGMA user_version=3;
COMMIT;

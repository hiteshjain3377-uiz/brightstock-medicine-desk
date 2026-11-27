//! Device-only pharmacy database. No network dependency or arbitrary SQL API.
mod checkout;
pub mod licence;
use argon2::{
    password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use rand_core::OsRng;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::{
    fs,
    path::{Component, Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

pub type Result<T> = std::result::Result<T, String>;
pub const SCHEMA_VERSION: i64 = 3;
/// Current pharmacy data file. `medico.db` is the pre-namespace file, kept untouched after upgrade.
pub const DB_FILE: &str = "medicolocal.db";
pub const LEGACY_DB_FILE: &str = "medico.db";
const BACKUP_FORMAT: &str = "medicolocal-local-backup-v2";
const LEGACY_BACKUP_FORMAT: &str = "medico-local-backup-v1";
const LEGACY_TABLES: &[&str] = &["identity", "documents", "requests", "migrations", "module_versions", "sequences"];
pub const SCHEDULED_BACKUPS: usize = 30;
const TABLES: &[&str] = &[
    "orders",
    "order_items",
    "catalog_items",
    "catalog_categories",
    "item_variants",
    "item_modifiers",
    "store_counters",
    "store_tables",
    "table_reservations",
    "customers",
    "customer_dues",
    "customer_due_ledger",
    "dues_audit_log",
    "cash_register",
    "settings",
    "bill_records",
    "expenses",
    "inventory_movements",
    "stock_receipts",
    "stock_outs",
    "customer_returns",
    "order_deletions",
    "promo_codes",
    "loyalty_discounts",
    "discount_milestones",
    "membership_plans",
    "membership_settings",
    "customer_memberships",
    "customer_stamps",
    "stamp_settings",
    "stamp_reminder_logs",
    "customer_wallet_transactions",
    "food_aggregators",
    "khata_entries",
    "daily_fresh_events",
    "daily_fresh_requests",
];

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}
fn timestamp() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}
fn valid_store(id: &str) -> Result<()> {
    uuid::Uuid::parse_str(id)
        .map(|_| ())
        .map_err(|_| "Invalid pharmacy identity".into())
}
fn table(name: &str) -> Result<()> {
    if TABLES.contains(&name) {
        Ok(())
    } else {
        Err("Unsupported local collection".into())
    }
}
fn mirror_collection(name: &str) -> Result<()> {
    if !name.is_empty() && name.len() <= 64 && name.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_') {
        Ok(())
    } else {
        Err("Unsupported local collection".into())
    }
}
fn hash(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}
fn safe_relative(path: &Path) -> bool {
    !path.as_os_str().is_empty() && path.components().all(|c| matches!(c, Component::Normal(_)))
}

pub fn validate_location(path: &Path) -> Result<()> {
    if !path.is_absolute() {
        return Err("Choose an absolute local folder".into());
    }
    let text = path.to_string_lossy().to_lowercase();
    if text.starts_with("\\\\")
        || text.starts_with("//")
        || path.components().any(|c| matches!(c, Component::ParentDir))
    {
        return Err("Network shares and parent-relative paths are not supported".into());
    }
    if ["onedrive", "dropbox", "google drive", "googledrive"]
        .iter()
        .any(|s| text.contains(s))
    {
        return Err("Choose a folder outside cloud-sync storage".into());
    }
    if fs::symlink_metadata(path)
        .map(|m| m.file_type().is_symlink())
        .unwrap_or(false)
    {
        return Err("Choose a real local folder, not a link".into());
    }
    Ok(())
}

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct Status {
    pub folder: String,
    pub store_id: String,
    pub schema_version: i64,
    pub unlocked: bool,
    pub last_backup: Option<String>,
    pub file_bytes: u64,
}
#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct Mutation {
    pub collection: String,
    pub key: String,
    pub value: Option<Value>,
}
#[derive(Serialize, Deserialize)]
struct FileEntry {
    path: String,
    sha256: String,
}
#[derive(Serialize, Deserialize)]
struct Manifest {
    format: String,
    store_id: String,
    schema_version: i64,
    created_at: u64,
    database_sha256: String,
    files: Vec<FileEntry>,
}

pub struct LocalDatabase {
    pub(crate) conn: Connection,
    root: PathBuf,
    pub(crate) store_id: String,
    unlocked: bool,
}
impl LocalDatabase {
    pub fn create(root: &Path, store_id: &str, password: &str) -> Result<Self> {
        valid_store(store_id)?;
        validate_location(root)?;
        if password.len() < 10 || password.len() > 128 {
            return Err("Use a local password between 10 and 128 characters".into());
        }
        if root.join("data").join(DB_FILE).exists() || root.join("data").join(LEGACY_DB_FILE).exists() {
            return Err("A database already exists here; open or restore it instead".into());
        }
        for dir in [
            "data",
            "backups",
            "files/logos",
            "files/attachments",
            "files/exports",
            "logs",
        ] {
            fs::create_dir_all(root.join(dir)).map_err(err)?;
        }
        let mut db = Self::open_connection(root, store_id, true)?;
        let salt = SaltString::generate(&mut OsRng);
        let password_hash = Argon2::default()
            .hash_password(password.as_bytes(), &salt)
            .map_err(err)?
            .to_string();
        db.conn
            .execute(
                "INSERT INTO medicolocal_identity(id,store_id,password_hash) VALUES(1,?1,?2)",
                params![store_id, password_hash],
            )
            .map_err(err)?;
        db.unlocked = true;
        Ok(db)
    }
    pub fn open(root: &Path, store_id: &str) -> Result<Self> {
        valid_store(store_id)?;
        validate_location(root)?;
        let current = root.join("data").join(DB_FILE);
        let legacy = root.join("data").join(LEGACY_DB_FILE);
        if !current.is_file() {
            if !legacy.is_file() {
                return Err(
                    "The pharmacy database is missing; reconnect its drive or restore a backup".into(),
                );
            }
            // One-time namespace upgrade: consistent SQLite copy; the original file is never modified.
            let source = Connection::open_with_flags(&legacy, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY).map_err(err)?;
            let staged = root.join("data").join(format!("{}.upgrading", DB_FILE));
            let _ = fs::remove_file(&staged);
            source.backup(rusqlite::DatabaseName::Main, &staged, None).map_err(err)?;
            drop(source);
            fs::rename(&staged, &current).map_err(err)?;
        }
        Self::open_connection(root, store_id, false)
    }
    fn open_connection(root: &Path, store_id: &str, creating: bool) -> Result<Self> {
        let file = root.join("data").join(DB_FILE);
        let conn = Connection::open_with_flags(
            &file,
            if creating {
                rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE
                    | rusqlite::OpenFlags::SQLITE_OPEN_CREATE
            } else {
                rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE
            },
        )
        .map_err(err)?;
        conn.busy_timeout(std::time::Duration::from_secs(5))
            .map_err(err)?;
        conn.execute_batch(
            "PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;",
        )
        .map_err(err)?;
        let version: i64 = conn
            .pragma_query_value(None, "user_version", |r| r.get(0))
            .map_err(err)?;
        if version > SCHEMA_VERSION {
            return Err("This database needs a newer MEDIco desktop release".into());
        }
        if version > 0 && version < SCHEMA_VERSION {
            fs::create_dir_all(root.join("backups")).map_err(err)?;
            conn.backup(
                rusqlite::DatabaseName::Main,
                root.join("backups").join(format!(
                    "pre-upgrade-{}-{}.db",
                    version,
                    uuid::Uuid::new_v4()
                )),
                None,
            )
            .map_err(err)?;
        }
        Self::migrate(&conn, version)?;
        if !creating {
            let identity: String = conn
                .query_row("SELECT store_id FROM medicolocal_identity WHERE id=1", [], |r| {
                    r.get(0)
                })
                .map_err(err)?;
            if identity != store_id {
                return Err("This database belongs to another pharmacy".into());
            }
        }
        Ok(Self {
            conn,
            root: root.to_path_buf(),
            store_id: store_id.into(),
            unlocked: false,
        })
    }
    fn migrate(conn: &Connection, version: i64) -> Result<()> {
        // The transaction ensures version is never advanced after a partial upgrade.
        let tx = conn.unchecked_transaction().map_err(err)?;
        // v3: rename pre-namespace internal tables in place (records, identity and request history kept).
        let legacy: i64 = tx.query_row("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='medico_identity'", [], |r| r.get(0)).map_err(err)?;
        if legacy > 0 {
            tx.execute_batch("DROP INDEX IF EXISTS medico_documents_store;").map_err(err)?;
            for t in LEGACY_TABLES {
                let exists: i64 = tx.query_row("SELECT count(*) FROM sqlite_master WHERE type='table' AND name=?1", [format!("medico_{}", t)], |r| r.get(0)).map_err(err)?;
                if exists > 0 {
                    tx.execute_batch(&format!("ALTER TABLE medico_{0} RENAME TO medicolocal_{0};", t)).map_err(err)?;
                }
            }
        }
        if version < 1 {
            tx.execute_batch("CREATE TABLE medicolocal_identity(id INTEGER PRIMARY KEY CHECK(id=1),store_id TEXT NOT NULL,password_hash TEXT NOT NULL); CREATE TABLE medicolocal_documents(collection TEXT NOT NULL, key TEXT NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload)), PRIMARY KEY(collection,key)); CREATE TABLE medicolocal_requests(id TEXT PRIMARY KEY,command TEXT NOT NULL,result TEXT NOT NULL); CREATE TABLE medicolocal_migrations(version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL); INSERT INTO medicolocal_migrations VALUES(1,strftime('%s','now'));").map_err(err)?;
        }
        if version < 2 {
            tx.execute_batch("CREATE TABLE medicolocal_module_versions(module TEXT PRIMARY KEY,version INTEGER NOT NULL,enabled INTEGER NOT NULL DEFAULT 0); CREATE TABLE medicolocal_sequences(name TEXT PRIMARY KEY,value INTEGER NOT NULL); INSERT INTO medicolocal_migrations VALUES(2,strftime('%s','now'));").map_err(err)?;
        }
        if version < 3 {
            tx.execute_batch("CREATE INDEX IF NOT EXISTS medicolocal_documents_store ON medicolocal_documents(collection,json_extract(payload,'$.store_id')); INSERT OR IGNORE INTO medicolocal_migrations VALUES(3,strftime('%s','now'));").map_err(err)?;
        }
        tx.pragma_update(None, "user_version", SCHEMA_VERSION)
            .map_err(err)?;
        tx.commit().map_err(err)
    }
    pub fn unlock(&mut self, password: &str) -> Result<()> {
        self.unlocked = false;
        let saved: String = self
            .conn
            .query_row(
                "SELECT password_hash FROM medicolocal_identity WHERE id=1",
                [],
                |r| r.get(0),
            )
            .map_err(err)?;
        let parsed = PasswordHash::new(&saved).map_err(err)?;
        Argon2::default()
            .verify_password(password.as_bytes(), &parsed)
            .map_err(|_| "Incorrect local password".to_string())?;
        self.unlocked = true;
        Ok(())
    }
    pub fn lock(&mut self) {
        self.unlocked = false;
    }
    pub(crate) fn authorised(&self) -> Result<()> {
        if self.unlocked {
            Ok(())
        } else {
            Err("Unlock this pharmacy database first".into())
        }
    }
    fn validate_mutation(&self, m: &Mutation) -> Result<()> {
        table(&m.collection)?;
        if m.key.is_empty() || m.key.len() > 256 {
            return Err("Invalid local record identity".into());
        }
        if let Some(v) = &m.value {
            if !v.is_object() {
                return Err("Local records must be objects".into());
            }
            if let Some(id) = v.get("store_id").and_then(Value::as_str) {
                if id != self.store_id {
                    return Err("Cross-pharmacy writes are forbidden".into());
                }
            }
            let record_key = v.get("id").or_else(|| v.get("key")).and_then(Value::as_str);
            if record_key != Some(m.key.as_str()) {
                return Err("Record key does not match payload identity".into());
            }
        }
        Ok(())
    }
    pub fn list(&self, collection: &str) -> Result<Vec<Value>> {
        self.authorised()?;
        table(collection)?;
        let mut stmt = self
            .conn
            .prepare("SELECT payload FROM medicolocal_documents WHERE collection=?1 ORDER BY key")
            .map_err(err)?;
        let rows = stmt
            .query_map([collection], |r| r.get::<_, String>(0))
            .map_err(err)?;
        rows.map(|r| serde_json::from_str(&r.map_err(err)?).map_err(err))
            .collect()
    }
    pub fn apply(&mut self, request_id: &str, changes: &[Mutation]) -> Result<()> {
        self.authorised()?;
        uuid::Uuid::parse_str(request_id).map_err(|_| "Invalid request identity".to_string())?;
        if changes.is_empty() || changes.len() > 10000 {
            return Err("Invalid transaction size".into());
        }
        // Financial writes must use dedicated native pharmacy commands, never the generic adapter.
        if changes.iter().any(|m| {
            [
                "orders",
                "order_items",
                "customer_due_ledger",
                "customer_wallet_transactions",
                "inventory_movements",
            ]
            .contains(&m.collection.as_str())
        }) {
            return Err(
                "Use a verified pharmacy transaction for financial and stock-ledger writes".into(),
            );
        }
        for m in changes {
            self.validate_mutation(m)?;
        }
        let fingerprint = hash(&serde_json::to_vec(changes).map_err(err)?);
        let tx = self
            .conn
            .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
            .map_err(err)?;
        let previous: Option<String> = tx
            .query_row(
                "SELECT command FROM medicolocal_requests WHERE id=?1",
                [request_id],
                |r| r.get(0),
            )
            .optional()
            .map_err(err)?;
        if let Some(p) = previous {
            if p != fingerprint {
                return Err("Request identity was reused for different changes".into());
            }
            return Ok(());
        }
        for m in changes {
            if let Some(v) = &m.value {
                tx.execute("INSERT INTO medicolocal_documents(collection,key,payload) VALUES(?1,?2,?3) ON CONFLICT(collection,key) DO UPDATE SET payload=excluded.payload",params![m.collection,m.key,v.to_string()]).map_err(err)?;
            } else {
                tx.execute(
                    "DELETE FROM medicolocal_documents WHERE collection=?1 AND key=?2",
                    params![m.collection, m.key],
                )
                .map_err(err)?;
            }
        }
        tx.execute(
            "INSERT INTO medicolocal_requests VALUES(?1,?2,'{}')",
            params![request_id, fingerprint],
        )
        .map_err(err)?;
        tx.commit().map_err(err)
    }
    /// Desktop write-through: persists one committed webview transaction atomically.
    /// The webview's tested Local adapters remain the business-rule owners; this file is
    /// the durable copy that survives reinstall, backup and restore. `key == "*"` with no
    /// value clears a collection (IndexedDB `clear()`).
    pub fn mirror(&mut self, request_id: &str, changes: &[Mutation]) -> Result<()> {
        self.authorised()?;
        uuid::Uuid::parse_str(request_id).map_err(|_| "Invalid request identity".to_string())?;
        if changes.is_empty() || changes.len() > 20000 {
            return Err("Invalid transaction size".into());
        }
        for m in changes {
            mirror_collection(&m.collection)?;
            if m.key == "*" && m.value.is_none() {
                continue;
            }
            if m.key.is_empty() || m.key.len() > 256 {
                return Err("Invalid local record identity".into());
            }
            if let Some(v) = &m.value {
                if !v.is_object() {
                    return Err("Local records must be objects".into());
                }
                if let Some(id) = v.get("store_id").and_then(Value::as_str) {
                    if id != self.store_id {
                        return Err("Cross-pharmacy writes are forbidden".into());
                    }
                }
            }
        }
        let fingerprint = hash(&serde_json::to_vec(changes).map_err(err)?);
        let tx = self
            .conn
            .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
            .map_err(err)?;
        let previous: Option<String> = tx
            .query_row("SELECT command FROM medicolocal_requests WHERE id=?1", [request_id], |r| r.get(0))
            .optional()
            .map_err(err)?;
        if let Some(p) = previous {
            return if p == fingerprint { Ok(()) } else { Err("Request identity was reused for different changes".into()) };
        }
        for m in changes {
            match (&m.value, m.key.as_str()) {
                (None, "*") => { tx.execute("DELETE FROM medicolocal_documents WHERE collection=?1", [&m.collection]).map_err(err)?; }
                (None, _) => { tx.execute("DELETE FROM medicolocal_documents WHERE collection=?1 AND key=?2", params![m.collection, m.key]).map_err(err)?; }
                (Some(v), _) => { tx.execute("INSERT INTO medicolocal_documents(collection,key,payload) VALUES(?1,?2,?3) ON CONFLICT(collection,key) DO UPDATE SET payload=excluded.payload", params![m.collection, m.key, v.to_string()]).map_err(err)?; }
            }
        }
        tx.execute("INSERT INTO medicolocal_requests VALUES(?1,?2,'{}')", params![request_id, fingerprint]).map_err(err)?;
        tx.commit().map_err(err)
    }
    /// Every stored collection, for hydrating the webview after unlock.
    pub fn dump(&self) -> Result<std::collections::BTreeMap<String, Vec<Value>>> {
        self.authorised()?;
        let mut stmt = self.conn.prepare("SELECT collection,payload FROM medicolocal_documents ORDER BY collection,key").map_err(err)?;
        let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))).map_err(err)?;
        let mut out = std::collections::BTreeMap::new();
        for row in rows {
            let (c, p) = row.map_err(err)?;
            out.entry(c).or_insert_with(Vec::new).push(serde_json::from_str(&p).map_err(err)?);
        }
        Ok(out)
    }
    pub fn import_browser(
        &mut self,
        dump: &std::collections::BTreeMap<String, Vec<Value>>,
    ) -> Result<usize> {
        self.authorised()?;
        let total: i64 = self
            .conn
            .query_row("SELECT count(*) FROM medicolocal_documents", [], |r| r.get(0))
            .map_err(err)?;
        if total != 0 {
            return Err(
                "Import requires an empty pharmacy database; existing records were not overwritten"
                    .into(),
            );
        }
        let mut changes = Vec::new();
        for (collection, rows) in dump {
            table(collection)?;
            for value in rows {
                let key = value
                    .get("id")
                    .or_else(|| value.get("key"))
                    .and_then(Value::as_str)
                    .ok_or("Imported record has no identity")?
                    .to_string();
                let m = Mutation {
                    collection: collection.clone(),
                    key,
                    value: Some(value.clone()),
                };
                self.validate_mutation(&m)?;
                changes.push(m);
            }
        }
        self.backup(false)?;
        let tx = self
            .conn
            .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
            .map_err(err)?;
        for m in &changes {
            tx.execute(
                "INSERT INTO medicolocal_documents VALUES(?1,?2,?3)",
                params![
                    m.collection,
                    m.key,
                    m.value
                        .as_ref()
                        .ok_or("Missing imported record")?
                        .to_string()
                ],
            )
            .map_err(err)?;
        }
        tx.commit().map_err(err)?;
        Ok(changes.len())
    }
    pub fn status(&self) -> Result<Status> {
        let last_backup = fs::read_dir(self.root.join("backups"))
            .map_err(err)?
            .filter_map(|e| e.ok())
            .filter(|e| e.path().join("manifest.json").is_file())
            .map(|e| e.file_name().to_string_lossy().to_string())
            .max();
        Ok(Status {
            folder: self.root.display().to_string(),
            store_id: self.store_id.clone(),
            schema_version: SCHEMA_VERSION,
            unlocked: self.unlocked,
            last_backup,
            file_bytes: fs::metadata(self.root.join("data").join(DB_FILE))
                .map_err(err)?
                .len(),
        })
    }
    pub fn backup(&self, scheduled: bool) -> Result<PathBuf> {
        self.authorised()?;
        let name = format!(
            "{}-{}-{}",
            if scheduled { "scheduled" } else { "manual" },
            timestamp(),
            uuid::Uuid::new_v4()
        );
        let dest = self.root.join("backups").join(name);
        fs::create_dir_all(&dest).map_err(err)?;
        self.conn
            .backup(rusqlite::DatabaseName::Main, dest.join(DB_FILE), None)
            .map_err(err)?;
        // Offline unlock hash must not be portable in a business-data backup.
        let copied = Connection::open(dest.join(DB_FILE)).map_err(err)?;
        copied
            .execute("UPDATE medicolocal_identity SET password_hash='' WHERE id=1", [])
            .map_err(err)?;
        copied
            .execute_batch("PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode=DELETE;")
            .map_err(err)?;
        drop(copied);
        let files = copy_files(&self.root.join("files"), &dest.join("files"))?;
        let manifest = Manifest {
            format: BACKUP_FORMAT.into(),
            store_id: self.store_id.clone(),
            schema_version: SCHEMA_VERSION,
            created_at: timestamp(),
            database_sha256: hash(&fs::read(dest.join(DB_FILE)).map_err(err)?),
            files,
        };
        fs::write(
            dest.join("manifest.json"),
            serde_json::to_vec_pretty(&manifest).map_err(err)?,
        )
        .map_err(err)?;
        if scheduled {
            let mut backups: Vec<_> = fs::read_dir(self.root.join("backups"))
                .map_err(err)?
                .filter_map(|e| e.ok())
                .filter(|e| {
                    e.file_name().to_string_lossy().starts_with("scheduled-")
                        && e.path().join("manifest.json").exists()
                })
                .collect();
            backups.sort_by_key(|e| e.file_name());
            let remove = backups.len().saturating_sub(SCHEDULED_BACKUPS);
            for e in backups.into_iter().take(remove) {
                fs::remove_dir_all(e.path()).map_err(err)?;
            }
        }
        Ok(dest)
    }
    pub fn verify_backup(&self, source: &Path) -> Result<()> {
        let manifest: Manifest =
            serde_json::from_slice(&fs::read(source.join("manifest.json")).map_err(err)?)
                .map_err(err)?;
        let (db_name, identity_table) = backup_layout(&manifest.format)?;
        if manifest.store_id != self.store_id
            || manifest.schema_version > SCHEMA_VERSION
        {
            return Err("Backup identity or version is incompatible".into());
        }
        if hash(&fs::read(source.join(db_name)).map_err(err)?) != manifest.database_sha256 {
            return Err("Backup database checksum mismatch".into());
        }
        for f in manifest.files {
            if !safe_relative(Path::new(&f.path)) {
                return Err("Unsafe backup file path".into());
            }
            if hash(&fs::read(source.join("files").join(f.path)).map_err(err)?) != f.sha256 {
                return Err("Backup attachment checksum mismatch".into());
            }
        }
        let conn = Connection::open_with_flags(
            source.join(db_name),
            rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
        )
        .map_err(err)?;
        let integrity: String = conn
            .query_row("PRAGMA integrity_check", [], |r| r.get(0))
            .map_err(err)?;
        let identity: String = conn
            .query_row(&format!("SELECT store_id FROM {} WHERE id=1", identity_table), [], |r| {
                r.get(0)
            })
            .map_err(err)?;
        if integrity != "ok" || identity != self.store_id {
            return Err("Backup database integrity/identity failed".into());
        }
        Ok(())
    }
    pub fn restore(&mut self, source: &Path) -> Result<()> {
        self.authorised()?;
        self.verify_backup(source)?;
        self.backup(false)?;
        // Prepare all attachment IO before touching the database.
        let staged = self
            .root
            .join(format!("files-restore-{}", uuid::Uuid::new_v4()));
        copy_files(&source.join("files"), &staged)?;
        let password_hash: String = self
            .conn
            .query_row(
                "SELECT password_hash FROM medicolocal_identity WHERE id=1",
                [],
                |r| r.get(0),
            )
            .map_err(err)?;
        // Restore through SQLite's API: safely replaces an open connection including WAL state.
        let manifest: Manifest =
            serde_json::from_slice(&fs::read(source.join("manifest.json")).map_err(err)?)
                .map_err(err)?;
        let (db_name, _) = backup_layout(&manifest.format)?;
        self.conn
            .restore(
                rusqlite::DatabaseName::Main,
                source.join(db_name),
                None::<fn(rusqlite::backup::Progress)>,
            )
            .map_err(err)?;
        // Older backups are upgraded to the medicolocal layout before the unlock is restored.
        Self::migrate(
            &self.conn,
            self.conn
                .pragma_query_value(None, "user_version", |r| r.get(0))
                .map_err(err)?,
        )?;
        self.conn
            .execute(
                "UPDATE medicolocal_identity SET password_hash=?1 WHERE id=1",
                [password_hash],
            )
            .map_err(err)?;
        // Original files are retained under their backup; staged replacement avoids partial copies.
        let original = self
            .root
            .join(format!("files-before-restore-{}", uuid::Uuid::new_v4()));
        fs::rename(self.root.join("files"), &original).map_err(err)?;
        fs::rename(staged, self.root.join("files")).map_err(err)?;
        Ok(())
    }
    /// Produces a verified destination without switching the configured source.
    /// The shell must persist the new path only after opening this copy successfully.
    /// Reopens the copied file at its new location keeping the current unlock.
    pub fn reopen_at(&self, destination: &Path) -> Result<Self> {
        self.authorised()?;
        let mut next = Self::open(destination, &self.store_id)?;
        next.unlocked = true;
        Ok(next)
    }
    pub fn copy_to_location(&self, destination: &Path) -> Result<()> {
        self.authorised()?;
        validate_location(destination)?;
        if destination.starts_with(&self.root) || self.root.starts_with(destination) {
            return Err("Choose a separate data location".into());
        }
        if destination.exists() && fs::read_dir(destination).map_err(err)?.next().is_some() {
            return Err("Choose an empty destination folder".into());
        }
        let backup = self.backup(false)?;
        self.verify_backup(&backup)?;
        fs::create_dir_all(destination.join("data")).map_err(err)?;
        fs::copy(backup.join(DB_FILE), destination.join("data").join(DB_FILE)).map_err(err)?;
        copy_files(&backup.join("files"), &destination.join("files"))?;
        for dir in ["backups", "logs"] {
            fs::create_dir_all(destination.join(dir)).map_err(err)?;
        }
        let password: String = self
            .conn
            .query_row(
                "SELECT password_hash FROM medicolocal_identity WHERE id=1",
                [],
                |r| r.get(0),
            )
            .map_err(err)?;
        let dest = Connection::open(destination.join("data").join(DB_FILE)).map_err(err)?;
        dest.execute(
            "UPDATE medicolocal_identity SET password_hash=?1 WHERE id=1",
            [password],
        )
        .map_err(err)?;
        let integrity: String = dest
            .query_row("PRAGMA integrity_check", [], |r| r.get(0))
            .map_err(err)?;
        if integrity != "ok" {
            return Err("Copied database failed integrity validation; original is retained".into());
        }
        Ok(())
    }
}
fn backup_layout(format: &str) -> Result<(&'static str, &'static str)> {
    match format {
        BACKUP_FORMAT => Ok((DB_FILE, "medicolocal_identity")),
        LEGACY_BACKUP_FORMAT => Ok((LEGACY_DB_FILE, "medico_identity")),
        _ => Err("Backup identity or version is incompatible".into()),
    }
}
fn copy_files(source: &Path, dest: &Path) -> Result<Vec<FileEntry>> {
    fs::create_dir_all(dest).map_err(err)?;
    let mut entries = Vec::new();
    fn visit(base: &Path, dir: &Path, dest: &Path, entries: &mut Vec<FileEntry>) -> Result<()> {
        for entry in fs::read_dir(dir).map_err(err)? {
            let e = entry.map_err(err)?;
            let kind = e.file_type().map_err(err)?;
            if kind.is_symlink() {
                return Err("Linked attachment files are not supported".into());
            }
            let p = e.path();
            let relative = p.strip_prefix(base).map_err(err)?;
            if !safe_relative(relative) {
                return Err("Unsafe attachment path".into());
            }
            if kind.is_dir() {
                fs::create_dir_all(dest.join(relative)).map_err(err)?;
                visit(base, &p, dest, entries)?;
            } else if kind.is_file() {
                let bytes = fs::read(&p).map_err(err)?;
                fs::write(dest.join(relative), &bytes).map_err(err)?;
                entries.push(FileEntry {
                    path: relative.to_string_lossy().into(),
                    sha256: hash(&bytes),
                });
            }
        }
        Ok(())
    }
    if source.exists() {
        visit(source, source, dest, &mut entries)?;
    }
    Ok(entries)
}

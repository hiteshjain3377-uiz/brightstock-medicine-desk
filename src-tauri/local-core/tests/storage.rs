use medico_local_core::{validate_location, LocalDatabase, Mutation};
use serde_json::json;
use std::{collections::BTreeMap, fs, path::Path};
const STORE: &str = "11111111-1111-4111-8111-111111111111";
const OTHER: &str = "22222222-2222-4222-8222-222222222222";
const PASSWORD: &str = "local-password-2026";
fn change(key: &str, value: i64) -> Mutation {
    Mutation {
        collection: "catalog_items".into(),
        key: key.into(),
        value: Some(
            json!({"id":key,"store_id":STORE,"stock":value,"manufacturer":"Original","medicine_batches":[{"id":"b1","qty":value,"expiry_date":"2027-11-25"}],"future_field":"keep"}),
        ),
    }
}
#[test]
fn real_file_reopens_locked() {
    let d = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap();
    db.apply(&uuid::Uuid::new_v4().to_string(), &[change("medicine", 17)])
        .unwrap();
    drop(db);
    assert!(d.path().join("data/medico.db").is_file());
    let mut db = LocalDatabase::open(d.path(), STORE).unwrap();
    assert!(db.list("catalog_items").is_err());
    assert!(db.unlock("wrong-password").is_err());
    db.unlock(PASSWORD).unwrap();
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 17);
}
#[test]
fn wrong_store_never_opens_or_writes() {
    let d = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap();
    let mut m = change("medicine", 1);
    m.value.as_mut().unwrap()["store_id"] = json!(OTHER);
    assert!(db.apply(&uuid::Uuid::new_v4().to_string(), &[m]).is_err());
    assert!(LocalDatabase::open(d.path(), OTHER).is_err());
    assert!(db.list("catalog_items").unwrap().is_empty());
}
#[test]
fn retries_do_not_reapply() {
    let d = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap();
    let id = uuid::Uuid::new_v4().to_string();
    db.apply(&id, &[change("medicine", 10)]).unwrap();
    db.apply(&id, &[change("medicine", 10)]).unwrap();
    assert!(db.apply(&id, &[change("medicine", 11)]).is_err());
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 10);
}
#[test]
fn failed_validation_saves_nothing() {
    let d = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap();
    let mut wrong = change("second", 12);
    wrong.collection = "arbitrary_sql".into();
    assert!(db
        .apply(
            &uuid::Uuid::new_v4().to_string(),
            &[change("first", 5), wrong]
        )
        .is_err());
    assert!(db.list("catalog_items").unwrap().is_empty());
}
#[test]
fn financial_rows_require_native_transaction() {
    let d = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap();
    let m = Mutation {
        collection: "orders".into(),
        key: "bill".into(),
        value: Some(json!({"id":"bill","store_id":STORE})),
    };
    assert!(db.apply(&uuid::Uuid::new_v4().to_string(), &[m]).is_err());
    assert!(db.list("orders").unwrap().is_empty());
}
#[test]
fn backup_restores_wal_data_files_and_keeps_unlock() {
    let d = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap();
    db.apply(&uuid::Uuid::new_v4().to_string(), &[change("medicine", 17)])
        .unwrap();
    fs::write(d.path().join("files/logos/logo.txt"), "before").unwrap();
    let b = db.backup(false).unwrap();
    db.apply(&uuid::Uuid::new_v4().to_string(), &[change("medicine", 99)])
        .unwrap();
    fs::write(d.path().join("files/logos/logo.txt"), "after").unwrap();
    db.restore(&b).unwrap();
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 17);
    assert_eq!(
        fs::read_to_string(d.path().join("files/logos/logo.txt")).unwrap(),
        "before"
    );
    db.lock();
    db.unlock(PASSWORD).unwrap();
    assert_eq!(db.list("catalog_items").unwrap()[0]["future_field"], "keep");
    let conn = rusqlite::Connection::open(b.join("medico.db")).unwrap();
    let hash: String = conn
        .query_row("SELECT password_hash FROM medico_identity", [], |r| {
            r.get(0)
        })
        .unwrap();
    assert_eq!(hash, "");
}
#[test]
fn bad_backup_cannot_change_live_data() {
    let d = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap();
    db.apply(&uuid::Uuid::new_v4().to_string(), &[change("medicine", 17)])
        .unwrap();
    let b = db.backup(false).unwrap();
    fs::write(b.join("medico.db"), "bad").unwrap();
    assert!(db.restore(&b).is_err());
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 17);
}
#[test]
fn import_preserves_fields_rejects_overwrite() {
    let d = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap();
    let dump = BTreeMap::from([
        (
            "catalog_items".into(),
            vec![change("medicine", 17).value.unwrap()],
        ),
        (
            "orders".into(),
            vec![json!({"id":"historical","store_id":STORE,"total_amount":29.5})],
        ),
    ]);
    assert_eq!(db.import_browser(&dump).unwrap(), 2);
    assert_eq!(db.list("orders").unwrap()[0]["total_amount"], 29.5);
    assert_eq!(db.list("catalog_items").unwrap()[0]["future_field"], "keep");
    assert!(db.import_browser(&dump).is_err());
}
#[test]
fn duplicate_import_rolls_back() {
    let d = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap();
    let row = change("medicine", 17).value.unwrap();
    assert!(db
        .import_browser(&BTreeMap::from([(
            "catalog_items".into(),
            vec![row.clone(), row]
        )]))
        .is_err());
    assert!(db.list("catalog_items").unwrap().is_empty());
}
#[test]
fn newer_schema_refuses_open() {
    let d = tempfile::tempdir().unwrap();
    drop(LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap());
    let conn = rusqlite::Connection::open(d.path().join("data/medico.db")).unwrap();
    conn.pragma_update(None, "user_version", 999).unwrap();
    drop(conn);
    assert!(LocalDatabase::open(d.path(), STORE).is_err());
}
#[test]
fn missing_database_is_not_created() {
    let d = tempfile::tempdir().unwrap();
    assert!(LocalDatabase::open(d.path(), STORE).is_err());
    assert!(!d.path().join("data/medico.db").exists());
}
#[test]
fn synced_and_network_locations_rejected() {
    assert!(validate_location(Path::new("//server/share")).is_err());
    assert!(validate_location(Path::new("/home/user/OneDrive/MEDIco")).is_err());
    assert!(validate_location(Path::new("relative/folder")).is_err());
}
#[test]
fn keep_thirty_scheduled_and_manual() {
    let d = tempfile::tempdir().unwrap();
    let db = LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap();
    let manual = db.backup(false).unwrap();
    for _ in 0..32 {
        db.backup(true).unwrap();
    }
    let count = fs::read_dir(d.path().join("backups"))
        .unwrap()
        .filter_map(|e| e.ok())
        .filter(|e| e.file_name().to_string_lossy().starts_with("scheduled-"))
        .count();
    assert_eq!(count, 30);
    assert!(manual.join("manifest.json").exists());
}
#[test]
fn location_copy_keeps_original_and_password() {
    let source = tempfile::tempdir().unwrap();
    let target = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(source.path(), STORE, PASSWORD).unwrap();
    db.apply(&uuid::Uuid::new_v4().to_string(), &[change("medicine", 17)])
        .unwrap();
    db.copy_to_location(target.path()).unwrap();
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 17);
    let mut moved = LocalDatabase::open(target.path(), STORE).unwrap();
    moved.unlock(PASSWORD).unwrap();
    assert_eq!(moved.list("catalog_items").unwrap()[0]["stock"], 17);
    assert_eq!(
        moved.list("catalog_items").unwrap()[0]["future_field"],
        "keep"
    );
}
#[test]
fn upgrade_preserves_old_records_and_backs_up_first() {
    let d = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap();
    db.apply(&uuid::Uuid::new_v4().to_string(), &[change("medicine", 17)])
        .unwrap();
    drop(db);
    let conn = rusqlite::Connection::open(d.path().join("data/medico.db")).unwrap();
    conn.execute_batch("DROP TABLE medico_module_versions; DROP TABLE medico_sequences; DROP INDEX medico_documents_store; DELETE FROM medico_migrations WHERE version=2; PRAGMA user_version=1;").unwrap();
    drop(conn);
    let mut upgraded = LocalDatabase::open(d.path(), STORE).unwrap();
    upgraded.unlock(PASSWORD).unwrap();
    assert_eq!(upgraded.status().unwrap().schema_version, 2);
    assert_eq!(upgraded.list("catalog_items").unwrap()[0]["stock"], 17);
    assert!(fs::read_dir(d.path().join("backups"))
        .unwrap()
        .filter_map(|e| e.ok())
        .any(|e| e
            .file_name()
            .to_string_lossy()
            .starts_with("pre-upgrade-1-")));
}

#[test]
fn mirror_persists_bills_clears_and_rejects_other_store() {
    let dir = tempfile::tempdir().unwrap();
    let store = "11111111-1111-4111-8111-111111111111";
    let mut db = LocalDatabase::create(dir.path(), store, "correct horse battery").unwrap();
    let bill = Mutation { collection: "orders".into(), key: "b1".into(), value: Some(json!({"id":"b1","store_id":store,"total_amount":30})) };
    let req = "22222222-2222-4222-8222-222222222222";
    db.mirror(req, &[bill.clone()]).unwrap();
    db.mirror(req, &[bill]).unwrap();
    drop(db);
    let mut db = LocalDatabase::open(dir.path(), store).unwrap();
    db.unlock("correct horse battery").unwrap();
    assert_eq!(db.dump().unwrap()["orders"].len(), 1);
    let bad = Mutation { collection: "orders".into(), key: "b2".into(), value: Some(json!({"id":"b2","store_id":"33333333-3333-4333-8333-333333333333"})) };
    assert!(db.mirror("44444444-4444-4444-8444-444444444444", &[bad]).is_err());
    let clear = Mutation { collection: "orders".into(), key: "*".into(), value: None };
    db.mirror("55555555-5555-4555-8555-555555555555", &[clear]).unwrap();
    assert!(db.dump().unwrap().get("orders").is_none());
}

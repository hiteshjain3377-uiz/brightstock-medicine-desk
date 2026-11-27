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
    assert!(d.path().join("data/medicolocal.db").is_file());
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
    let conn = rusqlite::Connection::open(b.join("medicolocal.db")).unwrap();
    let hash: String = conn
        .query_row("SELECT password_hash FROM medicolocal_identity", [], |r| {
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
    fs::write(b.join("medicolocal.db"), "bad").unwrap();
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
    let conn = rusqlite::Connection::open(d.path().join("data/medicolocal.db")).unwrap();
    conn.pragma_update(None, "user_version", 999).unwrap();
    drop(conn);
    assert!(LocalDatabase::open(d.path(), STORE).is_err());
}
#[test]
fn missing_database_is_not_created() {
    let d = tempfile::tempdir().unwrap();
    assert!(LocalDatabase::open(d.path(), STORE).is_err());
    assert!(!d.path().join("data/medicolocal.db").exists());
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
    let conn = rusqlite::Connection::open(d.path().join("data/medicolocal.db")).unwrap();
    conn.execute_batch("DROP TABLE medicolocal_module_versions; DROP TABLE medicolocal_sequences; DROP INDEX medicolocal_documents_store; DELETE FROM medicolocal_migrations WHERE version>=2; PRAGMA user_version=1;").unwrap();
    drop(conn);
    let mut upgraded = LocalDatabase::open(d.path(), STORE).unwrap();
    upgraded.unlock(PASSWORD).unwrap();
    assert_eq!(upgraded.status().unwrap().schema_version, 3);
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

#[test]
fn medicolocal_upgrade_preserves_legacy_file_and_all_pharmacy_fields() {
    let d = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap();
    let medicine = json!({"id":"m1","store_id":STORE,"name":"Tablet","stock":17,"manufacturer":"Original","rack_location":"A2","medicine_batches":[{"id":"batch","batch_number":"LOT-1","qty":17,"expiry_date":"2099-01-01","manufacturing_date":null,"mrp":50,"price_units":10}],"units_per_pack":10,"min_stock":4,"future_field":{"keep":true}});
    let bill = json!({"id":"bill","store_id":STORE,"total_amount":29.5,"tax_amount":4.5,"round_off_amount":0.5,"payment_breakdown":{"cash":29.5},"batch_commit":true});
    db.mirror(&uuid::Uuid::new_v4().to_string(), &[
        Mutation {collection:"catalog_items".into(),key:"m1".into(),value:Some(medicine.clone())},
        Mutation {collection:"orders".into(),key:"bill".into(),value:Some(bill.clone())},
    ]).unwrap();
    drop(db);
    let current = d.path().join("data/medicolocal.db");
    let legacy = d.path().join("data/medico.db");
    let conn = rusqlite::Connection::open(&current).unwrap();
    conn.execute_batch("DROP INDEX medicolocal_documents_store;").unwrap();
    for t in ["identity","documents","requests","migrations","module_versions","sequences"] {
        conn.execute_batch(&format!("ALTER TABLE medicolocal_{0} RENAME TO medico_{0};",t)).unwrap();
    }
    conn.execute_batch("DELETE FROM medico_migrations WHERE version=3; PRAGMA user_version=2; PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode=DELETE;").unwrap();
    drop(conn);
    fs::rename(current, &legacy).unwrap();
    let original = fs::read(&legacy).unwrap();
    let mut upgraded = LocalDatabase::open(d.path(), STORE).unwrap();
    upgraded.unlock(PASSWORD).unwrap();
    assert_eq!(upgraded.status().unwrap().schema_version,3);
    assert_eq!(upgraded.list("catalog_items").unwrap(),vec![medicine]);
    assert_eq!(upgraded.list("orders").unwrap(),vec![bill]);
    assert_eq!(fs::read(&legacy).unwrap(),original);
    let backup = upgraded.backup(false).unwrap();
    upgraded.verify_backup(&backup).unwrap();
    upgraded.restore(&backup).unwrap();
    drop(upgraded);
    let mut reopened = LocalDatabase::open(d.path(), STORE).unwrap();
    reopened.unlock(PASSWORD).unwrap();
    assert_eq!(reopened.list("catalog_items").unwrap()[0]["stock"],17);
}

#[test]
fn legacy_backup_restores_into_medicolocal_and_keeps_local_password() {
    let d = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(d.path(), STORE, PASSWORD).unwrap();
    db.apply(&uuid::Uuid::new_v4().to_string(), &[change("medicine",17)]).unwrap();
    let backup = db.backup(false).unwrap();
    let conn = rusqlite::Connection::open(backup.join("medicolocal.db")).unwrap();
    conn.execute_batch("DROP INDEX medicolocal_documents_store;").unwrap();
    for t in ["identity","documents","requests","migrations","module_versions","sequences"] {
        conn.execute_batch(&format!("ALTER TABLE medicolocal_{0} RENAME TO medico_{0};",t)).unwrap();
    }
    conn.execute_batch("DELETE FROM medico_migrations WHERE version=3; PRAGMA user_version=2;").unwrap();
    drop(conn);
    fs::rename(backup.join("medicolocal.db"), backup.join("medico.db")).unwrap();
    let mut manifest: serde_json::Value = serde_json::from_slice(&fs::read(backup.join("manifest.json")).unwrap()).unwrap();
    use sha2::{Digest, Sha256};
    manifest["format"] = json!("medico-local-backup-v1");
    manifest["schema_version"] = json!(2);
    manifest["database_sha256"] = json!(format!("{:x}",Sha256::digest(fs::read(backup.join("medico.db")).unwrap())));
    fs::write(backup.join("manifest.json"),serde_json::to_vec(&manifest).unwrap()).unwrap();
    db.apply(&uuid::Uuid::new_v4().to_string(), &[change("medicine",99)]).unwrap();
    db.restore(&backup).unwrap();
    db.lock(); db.unlock(PASSWORD).unwrap();
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"],17);
    assert_eq!(db.status().unwrap().schema_version,3);
}

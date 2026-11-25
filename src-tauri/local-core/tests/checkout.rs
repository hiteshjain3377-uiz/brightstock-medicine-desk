use medico_local_core::LocalDatabase;
use serde_json::{json, Value};
use std::collections::BTreeMap;
const STORE: &str = "11111111-1111-4111-8111-111111111111";
fn fixture() -> (tempfile::TempDir, LocalDatabase, Value, Vec<Value>) {
    let dir = tempfile::tempdir().unwrap();
    let mut db = LocalDatabase::create(dir.path(), STORE, "local-password-2026").unwrap();
    db.import_browser(&BTreeMap::from([("catalog_items".into(),vec![json!({"id":"medicine","store_id":STORE,"name":"Tablet","stock":30,"price":50,"units_per_pack":10,"medicine_batches":[{"id":"b1","batch_number":"LOT-1","qty":30,"expiry_date":"2099-01-01","mrp":50.0,"price_units":10}]})])])).unwrap();
    let order = json!({"id":uuid::Uuid::new_v4().to_string(),"store_id":STORE,"subtotal":100.0,"tax_amount":0.0,"discount_amount":0.0,"total_amount":100.0,"due_amount":0,"wallet_paid_amount":0});
    let lines = vec![
        json!({"id":"line-1","order_id":order["id"],"catalog_item_id":"medicine","quantity":2,"stock_units":20,"unit_price":50.0,"total_price":100.0,"batch_allocations":[{"batch_id":"b1","qty":20,"mrp":50.0,"price_units":10}]}),
    ];
    (dir, db, order, lines)
}
#[test]
fn strip_of_ten_deducts_twenty_base_units() {
    let (_d, mut db, o, l) = fixture();
    let saved = db
        .commit_stock_bill(&uuid::Uuid::new_v4().to_string(), &o, &l)
        .unwrap();
    assert_eq!(saved["order_number"], "L-000001");
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 10);
    assert_eq!(db.list("inventory_movements").unwrap()[0]["quantity"], -20);
    assert_eq!(db.list("orders").unwrap().len(), 1);
}
#[test]
fn loose_units_deduct_exact_number() {
    let (_d, mut db, mut o, mut l) = fixture();
    o["subtotal"] = json!(15.0);
    o["total_amount"] = json!(15.0);
    l[0]["quantity"] = json!(3);
    l[0]["stock_units"] = json!(3);
    l[0]["unit_price"] = json!(5.0);
    l[0]["total_price"] = json!(15.0);
    l[0]["batch_allocations"][0]["qty"] = json!(3);
    db.commit_stock_bill(&uuid::Uuid::new_v4().to_string(), &o, &l)
        .unwrap();
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 27);
}
#[test]
fn same_request_cannot_double_deduct() {
    let (_d, mut db, o, l) = fixture();
    let id = uuid::Uuid::new_v4().to_string();
    let a = db.commit_stock_bill(&id, &o, &l).unwrap();
    let b = db.commit_stock_bill(&id, &o, &l).unwrap();
    assert_eq!(a, b);
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 10);
    assert_eq!(db.list("inventory_movements").unwrap().len(), 1);
}
#[test]
fn insufficient_stock_rolls_back_all_rows() {
    let (_d, mut db, o, mut l) = fixture();
    l[0]["stock_units"] = json!(31);
    l[0]["batch_allocations"][0]["qty"] = json!(31);
    assert!(db
        .commit_stock_bill(&uuid::Uuid::new_v4().to_string(), &o, &l)
        .is_err());
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 30);
    assert!(db.list("orders").unwrap().is_empty());
    assert!(db.list("inventory_movements").unwrap().is_empty());
}
#[test]
fn allocation_units_must_match_quantity() {
    let (_d, mut db, o, mut l) = fixture();
    l[0]["stock_units"] = json!(21);
    assert!(db
        .commit_stock_bill(&uuid::Uuid::new_v4().to_string(), &o, &l)
        .is_err());
    assert!(db.list("order_items").unwrap().is_empty());
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 30);
}
#[test]
fn second_invalid_line_rolls_back_first() {
    let (_d, mut db, o, mut l) = fixture();
    let mut second = l[0].clone();
    second["id"] = json!("line-2");
    second["catalog_item_id"] = json!("missing");
    l.push(second);
    assert!(db
        .commit_stock_bill(&uuid::Uuid::new_v4().to_string(), &o, &l)
        .is_err());
    assert!(db.list("orders").unwrap().is_empty());
    assert!(db.list("inventory_movements").unwrap().is_empty());
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 30);
}
#[test]
fn mrp_changes_reject_without_stock_change() {
    let (_d, mut db, o, mut l) = fixture();
    l[0]["batch_allocations"][0]["mrp"] = json!(55.0);
    assert!(db
        .commit_stock_bill(&uuid::Uuid::new_v4().to_string(), &o, &l)
        .is_err());
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 30);
}
#[test]
fn dues_fail_closed_until_parity() {
    let (_d, mut db, mut o, l) = fixture();
    o["due_amount"] = json!(5.0);
    assert!(db
        .commit_stock_bill(&uuid::Uuid::new_v4().to_string(), &o, &l)
        .is_err());
    assert!(db.list("orders").unwrap().is_empty());
}
#[test]
fn expired_batch_cannot_be_sold() {
    let (_d, mut db, o, l) = fixture();
    let mut item = db.list("catalog_items").unwrap()[0].clone();
    item["medicine_batches"][0]["expiry_date"] = json!("2000-01-01");
    db.apply(
        &uuid::Uuid::new_v4().to_string(),
        &[medico_local_core::Mutation {
            collection: "catalog_items".into(),
            key: "medicine".into(),
            value: Some(item),
        }],
    )
    .unwrap();
    assert!(db
        .commit_stock_bill(&uuid::Uuid::new_v4().to_string(), &o, &l)
        .is_err());
    assert!(db.list("orders").unwrap().is_empty());
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 30);
}
#[test]
fn quarantined_batch_cannot_be_sold() {
    let (_d, mut db, o, l) = fixture();
    let mut item = db.list("catalog_items").unwrap()[0].clone();
    item["medicine_batches"][0]["quarantined"] = json!(true);
    db.apply(
        &uuid::Uuid::new_v4().to_string(),
        &[medico_local_core::Mutation {
            collection: "catalog_items".into(),
            key: "medicine".into(),
            value: Some(item),
        }],
    )
    .unwrap();
    assert!(db
        .commit_stock_bill(&uuid::Uuid::new_v4().to_string(), &o, &l)
        .is_err());
    assert_eq!(db.list("catalog_items").unwrap()[0]["stock"], 30);
}

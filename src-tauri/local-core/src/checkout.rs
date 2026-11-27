use crate::{LocalDatabase, Result};
use rusqlite::{params, OptionalExtension, Transaction};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};

fn number(row: &Value, key: &str) -> Result<f64> {
    let n = row
        .get(key)
        .and_then(|v| {
            v.as_f64()
                .or_else(|| v.as_str().and_then(|s| s.parse().ok()))
        })
        .ok_or_else(|| format!("Missing or invalid {}", key))?;
    if !n.is_finite() || n < 0.0 {
        return Err(format!("Invalid {}", key));
    }
    Ok(n)
}
fn units(row: &Value, key: &str) -> Result<i64> {
    let n = number(row, key)?;
    if n.fract() != 0.0 || n > 9_007_199_254_740_991.0 {
        return Err("Stock must be whole base units".into());
    }
    Ok(n as i64)
}
fn text<'a>(row: &'a Value, key: &str) -> Result<&'a str> {
    row.get(key)
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| format!("Missing {}", key))
}
fn load(tx: &Transaction, collection: &str, key: &str) -> Result<Option<Value>> {
    let saved: Option<String> = tx
        .query_row(
            "SELECT payload FROM medicolocal_documents WHERE collection=?1 AND key=?2",
            params![collection, key],
            |r| r.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;
    saved
        .map(|s| serde_json::from_str(&s).map_err(|e| e.to_string()))
        .transpose()
}
fn put(tx: &Transaction, collection: &str, key: &str, row: &Value) -> Result<()> {
    tx.execute("INSERT INTO medicolocal_documents VALUES(?1,?2,?3) ON CONFLICT(collection,key) DO UPDATE SET payload=excluded.payload",params![collection,key,row.to_string()]).map_err(|e|e.to_string())?;
    Ok(())
}

impl LocalDatabase {
    /// Atomic physical stock + bill transaction. Dues/wallet are deliberately rejected
    /// until their full native parity commands are installed; never fake ledger success.
    pub fn commit_stock_bill(
        &mut self,
        request_id: &str,
        order: &Value,
        lines: &[Value],
    ) -> Result<Value> {
        self.authorised()?;
        uuid::Uuid::parse_str(request_id).map_err(|_| "Invalid bill request identity")?;
        let id = text(order, "id")?;
        uuid::Uuid::parse_str(id).map_err(|_| "Invalid bill identity")?;
        if text(order, "store_id")? != self.store_id {
            return Err("Bill belongs to another pharmacy".into());
        }
        if lines.is_empty() || lines.len() > 1000 {
            return Err("Invalid bill lines".into());
        }
        for key in ["due_amount", "previous_dues_cleared", "wallet_paid_amount"] {
            if order.get(key).and_then(Value::as_f64).unwrap_or(0.0) != 0.0 {
                return Err(
                    "Native dues/wallet billing is not activated; no bill or stock changed".into(),
                );
            }
        }
        for key in ["subtotal", "tax_amount", "discount_amount", "total_amount"] {
            number(order, key)?;
        }
        let fingerprint = format!(
            "{:x}",
            Sha256::digest(serde_json::to_vec(&(order, lines)).map_err(|e| e.to_string())?)
        );
        let store = self.store_id.clone();
        let today = chrono::Local::now()
            .date_naive()
            .format("%Y-%m-%d")
            .to_string();
        let now = chrono::Utc::now().to_rfc3339();
        let tx = self
            .conn
            .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
            .map_err(|e| e.to_string())?;
        let prior: Option<(String, String)> = tx
            .query_row(
                "SELECT command,result FROM medicolocal_requests WHERE id=?1",
                [request_id],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()
            .map_err(|e| e.to_string())?;
        if let Some((p, result)) = prior {
            if p != fingerprint {
                return Err("Bill request was reused for a different cart".into());
            }
            return serde_json::from_str(&result).map_err(|e| e.to_string());
        }
        if load(&tx, "orders", id)?.is_some() {
            return Err("This bill identity is already saved".into());
        }
        let mut subtotal = 0.0;
        for line in lines {
            if text(line, "order_id")? != id {
                return Err("Bill line belongs to another bill".into());
            }
            let line_id = text(line, "id")?;
            if load(&tx, "order_items", line_id)?.is_some() {
                return Err("Bill line identity already exists".into());
            }
            let quantity = number(line, "quantity")?;
            if quantity == 0.0 {
                return Err("Bill quantity must be positive".into());
            }
            let price = number(line, "unit_price")?;
            let total = number(line, "total_price")?;
            if ((price * quantity - total) * 100.0).round().abs() > 1.0 {
                return Err("Line total does not match its saved quantity and price".into());
            }
            subtotal += total;
            let item_id = text(line, "catalog_item_id")?;
            let mut item =
                load(&tx, "catalog_items", item_id)?.ok_or("Medicine missing from this device")?;
            if text(&item, "store_id")? != store
                || item.get("is_available") == Some(&Value::Bool(false))
            {
                return Err("Medicine unavailable in this pharmacy".into());
            }
            let wanted = if line.get("stock_units").is_some() {
                units(line, "stock_units")?
            } else {
                units(line, "quantity")?
            };
            if wanted <= 0 {
                return Err("Positive stock units required".into());
            }
            let before = units(&item, "stock")?;
            let mut batches = item
                .get("medicine_batches")
                .and_then(Value::as_array)
                .cloned()
                .ok_or("Native checkout requires saved pharmacy batches")?;
            let allocations = line
                .get("batch_allocations")
                .and_then(Value::as_array)
                .ok_or("Confirm the medicine batch before checkout")?;
            let mut taken = 0;
            for a in allocations {
                let batch_id = text(a, "batch_id")?;
                let q = units(a, "qty")?;
                if q <= 0 {
                    return Err("Invalid batch allocation".into());
                }
                let b = batches
                    .iter_mut()
                    .find(|b| b.get("id").and_then(Value::as_str) == Some(batch_id))
                    .ok_or("Batch missing")?;
                if b.get("quarantined") == Some(&json!(true))
                    || b.get("is_quarantined") == Some(&json!(true))
                    || b.get("status")
                        .and_then(Value::as_str)
                        .map(|s| s != "active")
                        .unwrap_or(false)
                {
                    return Err("Batch is quarantined or unavailable".into());
                }
                let expiry = text(b, "expiry_date")?;
                chrono::NaiveDate::parse_from_str(expiry, "%Y-%m-%d")
                    .map_err(|_| "Invalid batch expiry")?;
                if expiry < today.as_str() {
                    return Err("Expired batches cannot be sold".into());
                }
                let batch_qty = units(b, "qty")?;
                if q > batch_qty {
                    return Err("Batch stock changed; review this bill".into());
                }
                let mrp = b
                    .get("mrp")
                    .or_else(|| item.get("price"))
                    .and_then(Value::as_f64)
                    .ok_or("Batch MRP missing")?;
                let price_units = b
                    .get("price_units")
                    .or_else(|| item.get("units_per_pack"))
                    .and_then(Value::as_i64)
                    .unwrap_or(1);
                if a.get("mrp").and_then(Value::as_f64) != Some(mrp)
                    || a.get("price_units").and_then(Value::as_i64) != Some(price_units)
                {
                    return Err("Batch MRP or packing changed; reconfirm this bill".into());
                }
                b["qty"] = json!(batch_qty - q);
                let stock_before = before - taken;
                taken += q;
                let movement_id = format!("{}:{}", line_id, batch_id);
                if load(&tx, "inventory_movements", &movement_id)?.is_some() {
                    return Err("Duplicate batch allocation".into());
                }
                put(
                    &tx,
                    "inventory_movements",
                    &movement_id,
                    &json!({"id":movement_id,"store_id":store,"catalog_item_id":item_id,"item_name":item["name"],"batch_id":batch_id,"batch_number":b["batch_number"],"movement_type":"sale","quantity":-q,"stock_before":stock_before,"stock_after":before-taken,"mrp":mrp,"performed_by":"Local Admin","created_at":now}),
                )?;
            }
            if taken != wanted || taken > before {
                return Err("Allocated batch units do not match bill stock units".into());
            }
            let remaining: i64 = batches
                .iter()
                .map(|b| units(b, "qty"))
                .collect::<Result<Vec<_>>>()?
                .iter()
                .sum();
            if remaining != before - taken {
                return Err("Batch totals and medicine stock need reconciliation".into());
            }
            item["medicine_batches"] = json!(batches);
            item["stock"] = json!(remaining);
            let earliest = batches
                .iter()
                .filter(|b| b.get("qty").and_then(Value::as_i64).unwrap_or(0) > 0)
                .min_by_key(|b| {
                    b.get("expiry_date")
                        .and_then(Value::as_str)
                        .unwrap_or("9999-12-31")
                });
            item["expiry_date"] = earliest
                .map(|b| b["expiry_date"].clone())
                .unwrap_or(Value::Null);
            item["batch_number"] = earliest
                .map(|b| b["batch_number"].clone())
                .unwrap_or(Value::Null);
            put(&tx, "catalog_items", item_id, &item)?;
            put(&tx, "order_items", line_id, line)?;
        }
        if ((subtotal - number(order, "subtotal")?) * 100.0)
            .round()
            .abs()
            > 1.0
        {
            return Err("Bill subtotal does not match its lines".into());
        }
        tx.execute("INSERT INTO medicolocal_sequences VALUES('bill',1) ON CONFLICT(name) DO UPDATE SET value=value+1",[]).map_err(|e|e.to_string())?;
        let sequence: i64 = tx
            .query_row(
                "SELECT value FROM medicolocal_sequences WHERE name='bill'",
                [],
                |r| r.get(0),
            )
            .map_err(|e| e.to_string())?;
        let mut saved = order.clone();
        saved["order_number"] = json!(format!("L-{:06}", sequence));
        saved["batch_commit"] = json!(true);
        saved["is_counter_origin"] = json!(false);
        saved["created_at"] = json!(now);
        put(&tx, "orders", id, &saved)?;
        tx.execute(
            "INSERT INTO medicolocal_requests VALUES(?1,?2,?3)",
            params![request_id, fingerprint, saved.to_string()],
        )
        .map_err(|e| e.to_string())?;
        tx.commit().map_err(|e| e.to_string())?;
        Ok(saved)
    }
}

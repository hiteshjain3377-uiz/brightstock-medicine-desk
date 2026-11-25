//! Only public keys live in the installed application. The service signs leases.
use base64::{engine::general_purpose::STANDARD, Engine};
use ed25519_dalek::{Signature, Verifier, VerifyingKey};
use serde::{Deserialize, Serialize};

pub const OFFLINE_ALLOWANCE_SECONDS: i64 = 7 * 24 * 60 * 60;
#[derive(Serialize, Deserialize, Debug, PartialEq)]
pub struct Lease {
    pub store_id: String,
    pub device_id: String,
    pub tier: String,
    pub issued_at: i64,
    pub subscription_end: i64,
    pub offline_until: i64,
}
pub fn verify_lease(
    payload_base64: &str,
    signature_base64: &str,
    public_key: &[u8; 32],
    store: &str,
    device: &str,
    now: i64,
    last_seen: i64,
) -> Result<Lease, String> {
    let payload = STANDARD
        .decode(payload_base64)
        .map_err(|_| "Invalid licence payload")?;
    if payload.len() > 4096 {
        return Err("Licence payload too large".into());
    }
    let signature = Signature::from_slice(
        &STANDARD
            .decode(signature_base64)
            .map_err(|_| "Invalid licence signature")?,
    )
    .map_err(|_| "Invalid licence signature")?;
    VerifyingKey::from_bytes(public_key)
        .map_err(|_| "Invalid licence authority")?
        .verify(&payload, &signature)
        .map_err(|_| "Licence signature verification failed")?;
    let lease: Lease = serde_json::from_slice(&payload).map_err(|_| "Invalid licence fields")?;
    if lease.store_id != store || lease.device_id != device || lease.tier != "local" {
        return Err("Licence does not belong to this Local pharmacy/device".into());
    }
    if now < last_seen - 300 || now < lease.issued_at - 300 {
        return Err("Clock changed; connect to verify your licence".into());
    }
    if lease.offline_until > lease.issued_at + OFFLINE_ALLOWANCE_SECONDS
        || lease.offline_until > lease.subscription_end
        || lease.offline_until <= lease.issued_at
    {
        return Err("Invalid offline licence allowance".into());
    }
    if now >= lease.subscription_end || now >= lease.offline_until {
        return Err(
            "Connect to renew or verify your Local licence; records remain available".into(),
        );
    }
    Ok(lease)
}

#[cfg(test)]
mod tests {
    use super::*;
    use ed25519_dalek::{Signer, SigningKey};
    fn signed(end: i64, until: i64) -> (String, String, [u8; 32]) {
        let key = SigningKey::from_bytes(&[7; 32]);
        let bytes = serde_json::to_vec(&Lease {
            store_id: "store".into(),
            device_id: "device".into(),
            tier: "local".into(),
            issued_at: 1000,
            subscription_end: end,
            offline_until: until,
        })
        .unwrap();
        (
            STANDARD.encode(&bytes),
            STANDARD.encode(key.sign(&bytes).to_bytes()),
            key.verifying_key().to_bytes(),
        )
    }
    #[test]
    fn valid_device_lease_is_verified() {
        let (p, s, k) = signed(900000, 1000 + 604800);
        assert_eq!(
            verify_lease(&p, &s, &k, "store", "device", 1100, 1100)
                .unwrap()
                .tier,
            "local"
        );
    }
    #[test]
    fn seven_days_is_the_limit() {
        let (p, s, k) = signed(900000, 1000 + 604801);
        assert!(verify_lease(&p, &s, &k, "store", "device", 1100, 1100).is_err());
        assert_eq!(OFFLINE_ALLOWANCE_SECONDS, 604800);
    }
    #[test]
    fn paid_expiry_is_never_extended() {
        let (p, s, k) = signed(2000, 3000);
        assert!(verify_lease(&p, &s, &k, "store", "device", 1100, 1100).is_err());
        let (p, s, k) = signed(2000, 2000);
        assert!(verify_lease(&p, &s, &k, "store", "device", 2000, 2000).is_err());
    }
    #[test]
    fn signature_and_device_are_required() {
        let (p, s, k) = signed(900000, 2000);
        assert!(verify_lease(&p, &s, &k, "store", "other", 1100, 1100).is_err());
        assert!(verify_lease(&p, &s, &[1; 32], "store", "device", 1100, 1100).is_err());
    }
    #[test]
    fn clock_rollback_requires_online_check() {
        let (p, s, k) = signed(900000, 2000);
        assert!(verify_lease(&p, &s, &k, "store", "device", 1100, 1500).is_err());
    }
}

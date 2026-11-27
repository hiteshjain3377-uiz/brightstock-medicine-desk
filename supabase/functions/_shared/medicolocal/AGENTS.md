# Software-only platform boundary
- Keep namespace isolation unconditional and service acceptance explicit; unaccepted actions fail closed rather than falling back to another product.
- Route private platform access through saved-credential verification and the shared relation/secret policy; nested reads must not bypass table allowlists or return secrets.
- Keep operational pharmacy payloads off online transports and retain device adapters; storage-mode defaults cannot re-enable cloud business writes.
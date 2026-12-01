# Software-only platform boundary
- Build Head Admin subscriptions from active saved Local plans through subscription.ts, retaining exact plan keys and server prices; never alias Local to Starter or infer a trial from store creation.
- Keep namespace isolation unconditional and service acceptance explicit; unaccepted actions fail closed rather than falling back to another product.
- Route private platform access through saved-credential verification and the shared relation/secret policy; nested reads must not bypass table allowlists or return secrets.
- Keep operational pharmacy payloads off online transports and retain device adapters; storage-mode defaults cannot re-enable cloud business writes.- Store sign-in is verified only by medicolocal-verify-store-login, which returns a server-signed store session; platform-data accepts it for read-only access to that store's own rows, so store passwords never reach the screen.

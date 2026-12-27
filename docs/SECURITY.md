# Security & Integrity Guide

## Implemented Safeguards
- **Authentication & Sessions**: Server-side `crypto.scryptSync` password hashing (per-user 16-byte random salt) verified via `crypto.timingSafeEqual`. Supports one-time first-run administrator setup (`POST /api/auth/bootstrap`, locks automatically after claim) and optional `ADMIN_PASSCODE` override. Opaque Bearer session tokens are stored in server memory (12h TTL) and held strictly in browser JS memory on the client.
- **Server-Enforced RBAC & Tenant Isolation**: Protected `/api/workspace/*` and `/api/vault/*` endpoints require a valid Bearer token, enforce role permissions (`org_admin`, `legal_counsel`, `compliance_officer`, `ai_engineer`, `auditor_readonly`), and strictly scope reads/writes/deletes to the caller's `org_id` (returning `403` on cross-organisation access).
- **Encrypted Local Evidence Vault**: `/api/vault/upload` and `/api/vault/:id/download` encrypt raw evidence binaries at rest using **AES-256-GCM** (`[12-byte IV][16-byte GCM auth tag][ciphertext]`), confine file paths under `data/vault/`, enforce MIME allowlist and `10 MB` cap, and verify SHA-256 integrity on upload and download. Uses `EVIDENCE_VAULT_KEY` (64 hex chars) when configured, or an ephemeral in-memory 256-bit key per process run (never persisted to disk).
- **Persistent Multi-Tenant Store**: `WorkspaceStore` writes org-scoped records atomically via temp-file + rename (`data/workspace-store.json`, `0600` file mode).
- **Input Sanitization**: `sanitizePlainObject()` strips prototype-pollution keys (`__proto__`, `constructor`, `prototype`), enforces string length caps (`4000` chars), and limits array lengths (`100` items).
- **Malformed Payload Handling**: Express error middleware converts malformed JSON into HTTP `400` responses without leaking stack traces.
- **Evidence Validation**: `/api/evidence/validate` enforces an explicit MIME allowlist (PDF, DOCX, XLSX, TXT, MD, CSV, JSON, PNG, JPEG), a `10 MB` cap, and `http://`/`https://` URL checks (rejecting `javascript:` and `data:` URIs).
- **CSV Formula Injection Mitigation**: `csvEscape()` prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with a leading apostrophe.
- **Tamper-Evident Audit Ledger**: `AuditLedger` persists append-only events to `data/audit-ledger.jsonl` and links each event to the previous entry via SHA-256 hashing; `/api/audit/verify` detects alterations or broken links.
- **HTTP Hardening & Rate Limiting**: `x-powered-by` disabled, `X-Request-Id`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and per-IP sliding-window rate limiting (`120 req/min` on `/api/*`).

## Remaining External Infrastructure (See `FUTUREROADMAP.md`)
1. **Managed Multi-Tenant Database**: Migrate single-node atomic JSON storage to PostgreSQL (Cloud SQL) or Firestore for multi-instance locking, PITR, and backups.
2. **Enterprise SSO / OIDC / SAML**: Integrate an external identity provider with MFA, SCIM provisioning, and distributed Redis-backed sessions.
3. **KMS-Backed Object Storage & Malware Scanning**: Move encrypted evidence blobs from local disk to S3/GCS with KMS envelope encryption, automated key rotation, Object Lock retention, and antivirus scanning.


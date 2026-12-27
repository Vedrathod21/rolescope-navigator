# ROLESCOPE NAVIGATOR — Future Roadmap

This document clearly separates **(A) capabilities now implemented and verified locally** in ROLESCOPE NAVIGATOR v2.0.0 from **(B) enterprise capabilities that require external cloud infrastructure provisioning**.

---

## A. Implemented & Verified Locally (No External Infrastructure Required)

These controls are built directly into the Node.js 22 / Express / TypeScript backend and verified by automated integration tests:

| Area | Implemented Capability | Key Implementation Details |
| :--- | :--- | :--- |
| **Persistent Multi-Tenant Store** | Org-scoped server-side persistence for organisations, users, deployments, compliance tasks, and evidence metadata. | `src/server/store.ts` (`WorkspaceStore`) using atomic temp-file + rename JSON writes (`data/workspace-store.json`, `0600` file mode). Configurable via `WORKSPACE_STORE_PATH`. |
| **Tamper-Evident Audit Ledger** | Append-only SHA-256 hash-chained governance event log with chain integrity verification endpoint (`/api/audit/verify`). | `src/rolescope/audit.ts` persisting to `data/audit-ledger.jsonl` (configurable via `AUDIT_LOG_PATH`). |
| **Authentication & Sessions** | Real server-side authentication with `scrypt` password hashing, random per-user 16-byte salt, constant-time comparison (`crypto.timingSafeEqual`), and opaque Bearer session tokens (12-hour TTL). | `src/server/auth.ts` (`AuthService`). Supports first-run one-time administrator claim (`POST /api/auth/bootstrap`, locks automatically once claimed) or optional `ADMIN_PASSCODE` env override. Client stores Bearer tokens strictly in JS/React memory. |
| **Server-Enforced RBAC & Tenant Isolation** | Every `/api/workspace/*` and `/api/vault/*` endpoint verifies the Bearer token, enforces role permissions (`org_admin`, `legal_counsel`, `compliance_officer`, `ai_engineer`, `auditor_readonly`), and isolates records strictly by `org_id`. | Cross-organisation requests return HTTP `403`. Non-platform users cannot create organisations or query other tenants' deployments, tasks, evidence, or encrypted blobs. |
| **Encrypted Local Evidence Vault** | Raw evidence binaries (PDF, DOCX, XLSX, TXT, MD, CSV, JSON, PNG, JPEG; up to 10 MB) encrypted at rest with **AES-256-GCM** (`[12-byte IV][16-byte GCM auth tag][ciphertext]`), path-confined under `data/vault/`, and verified by SHA-256 on upload and download. | `src/server/vault.ts` (`EncryptedEvidenceVault`). Uses `EVIDENCE_VAULT_KEY` (64 hex chars / 32 bytes) when configured, or an ephemeral in-memory 256-bit key per process run (never written to disk). |
| **Deterministic Engine & Exports** | EU AI Act (Regulation (EU) 2024/1689) rule engine (`R-01`–`R-08`, `R-G1`, `K-01`–`K-07`, `C-01`–`C-05`), OpenAPI 3.0.3 spec (`/api/openapi.json`), formula-safe CSV, Markdown, DOCX, and PDF report exports. | `src/rolescope/*` and `src/server/openapi.ts`. |

> **Operational Note for Local Vault Keys**: Set a stable 64-hex-character `EVIDENCE_VAULT_KEY` in your deployment environment before uploading long-lived evidence files. When `EVIDENCE_VAULT_KEY` is unset, an ephemeral key is held only in server RAM and encrypted files uploaded during that run cannot be decrypted after a restart.

---

## B. Requires External Cloud Infrastructure (Not Yet Provisioned)

The following items are intentionally deferred until the corresponding managed cloud infrastructure, identity provider, or regulatory governance sign-offs are provisioned:

### 1. Managed Multi-Tenant Database (PostgreSQL / Cloud SQL or Firestore)
- **Why needed**: A single-file atomic JSON store is dependable for single-instance and low-to-medium concurrency deployments, but does not provide multi-node transactional locking, point-in-time recovery (PITR), read replicas, or automated backups.
- **Planned architecture**:
  - Replace or wrap `WorkspaceStore` behind a repository interface targeting **Cloud SQL (PostgreSQL 16)** with Drizzle ORM migrations and row-level security (`org_id` policy enforcement), **or** **Firebase Firestore** with tenant-scoped security rules.
  - Move `AuditLedger` to an append-only SQL table with WORM/trigger immutability and periodic cryptographic checkpointing.
  - Target SLA: daily automated snapshots, PITR, connection pooling, and multi-AZ failover.

### 2. Enterprise SSO / OIDC / SAML Identity Provider
- **Why needed**: Local `scrypt` email/password accounts satisfy single-team and pilot security, but enterprises require centralised identity lifecycle, MFA enforcement, SCIM deprovisioning, and passwordless SSO.
- **Planned architecture**:
  - Integrate **OIDC / SAML 2.0** (e.g., Microsoft Entra ID, Okta, Keycloak, or Google Workspace SSO) with short-lived JWTs validated against JWKS endpoints.
  - Map IdP directory groups directly to `org_admin`, `legal_counsel`, `compliance_officer`, `ai_engineer`, and `auditor_readonly`.
  - Add server-side refresh token rotation, brute-force lockout, and hardware-backed MFA requirements.

### 3. KMS-Managed Encrypted Object Storage & Malware Scanning
- **Why needed**: Local AES-256-GCM disk storage (`data/vault/`) binds encrypted files to a single host filesystem and relies on environment-supplied keys without automated key rotation or antivirus scanning.
- **Planned architecture**:
  - Store encrypted evidence blobs in **Cloud Storage (GCS)** or **Amazon S3** with **envelope encryption via Cloud KMS / AWS KMS** and automatic key rotation policies.
  - Scan uploaded binaries asynchronously (e.g., ClamAV / managed malware scanning) before transitioning evidence status from `quarantined` to `pending`.
  - Serve large downloads via short-lived signed URLs and enforce bucket-level Object Lock / legal hold retention matching EU AI Act Art. 18 (10-year technical documentation retention).

### 4. Distributed Sessions, Rate Limiting & High Availability
- **Why needed**: Current session tokens and per-IP rate-limit buckets live inside single-process Node.js memory. Restarts invalidate active sessions, and horizontal autoscaling requires shared state.
- **Planned architecture**:
  - Back sessions and sliding-window rate limits with **Redis / Memorystore**.
  - Deploy behind a TLS-terminating load balancer / reverse proxy with strict HSTS, CSP tuned for the production origin, centralised OpenTelemetry tracing, and structured JSON log shipping to SIEM.

### 5. Optional AI Document-Assistance Workflows (Strictly Non-Authoritative)
- **Why intentionally omitted**: ROLESCOPE NAVIGATOR's classification engine **must remain 100% deterministic, reproducible, and legally defensible** under EU AI Act audit scrutiny. LLMs must never make or override role/risk determinations.
- **Future safe scope (human-in-the-loop only)**:
  - Extract candidate *draft* facts from uploaded vendor contracts or model cards, citing exact source page/paragraph references.
  - Pre-fill draft plain-language explanations or executive summaries marked clearly as **"AI-Assisted Draft — Requires Human Legal Review"**.
  - Require explicit human acceptance before any extracted fact enters the deterministic `RoleScopeEngine`.

### 6. Regulatory & Compliance Operations Maturity
- Automated EUR-Lex / AI Office guidance change-monitoring pipeline with versioned legal catalog diffs.
- Formal legal sign-off workflow with cryptographic e-signatures (eIDAS) and dual-control approvals on high-risk / prohibited overrides.
- Independent third-party penetration testing, SBOM generation, and SOC 2 Type II / ISO 27001 evidence mapping for the platform itself.

---

## Migration Path Summary

| Phase | Target State | Dependency |
| :--- | :--- | :--- |
| **Current (v2.0.0)** | Persistent atomic JSON store, `scrypt` auth + RBAC + tenant isolation, AES-256-GCM local vault, append-only SHA-256 JSONL audit log. | None (runs self-contained on Node.js 22). |
| **Phase 1 — Cloud Data** | Cloud SQL (PostgreSQL) or Firestore repository + GCS/S3 KMS object storage + Redis sessions. | Managed cloud database & bucket provisioning. |
| **Phase 2 — Enterprise IAM** | OIDC/SAML SSO, MFA, SCIM provisioning, dual-control legal sign-off. | Customer/enterprise IdP credentials. |
| **Phase 3 — Assurance & AI Assist** | Malware scanning, immutable legal holds, optional non-authoritative contract/model-card fact extraction drafts. | Security ops & optional AI API budget/governance sign-off. |

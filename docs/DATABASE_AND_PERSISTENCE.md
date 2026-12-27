# Database & Persistence Architecture

## Current Verified Storage (v2.0.0)
- **Server Audit Ledger**: Append-only SHA-256 hash-chained JSONL log at `data/audit-ledger.jsonl` (configurable via `AUDIT_LOG_PATH`). Survives server restarts and is integrity-checked on demand via `GET /api/audit/verify`.
- **Workspace State**: Registry snapshots, evidence metadata/SHA-256 digests, compliance tasks, organisation profiles, team directory, and settings persist in browser `localStorage` with full JSON backup/restore under **Settings**.
- **Generated Benchmark Deliverables**: Verified DOCX and PDF master reports stored under `docs/deliverables/`.

## Production Relational Migration Target (PostgreSQL / Cloud SQL)
When multi-user collaboration, server-enforced RBAC, and cross-device persistence are required, migrate workspace collections into the following normalized schema:

```mermaid
erDiagram
    ORGANISATIONS ||--o{ USERS : "employs"
    ORGANISATIONS ||--o{ DEPLOYMENTS : "owns"
    DEPLOYMENTS ||--o{ ASSESSMENTS : "has snapshots"
    ASSESSMENTS ||--o{ DECISION_STEPS : "records"
    ASSESSMENTS ||--o{ COMPLIANCE_TASKS : "generates"
    DEPLOYMENTS ||--o{ EVIDENCE_ITEMS : "supported by"
    ORGANISATIONS ||--o{ AUDIT_EVENTS : "logs"

    ORGANISATIONS {
        uuid id PK
        text name
        text jurisdiction
        text sector
    }
    USERS {
        uuid id PK
        uuid org_id FK
        text email
        text role
    }
    DEPLOYMENTS {
        uuid id PK
        uuid org_id FK
        text system_name
        text model_family
    }
    ASSESSMENTS {
        uuid id PK
        uuid deployment_id FK
        int version_number
        text rule_version
        text primary_role
        text risk_tier
        bool requires_legal_review
        timestamptz classified_at
    }
    EVIDENCE_ITEMS {
        uuid id PK
        uuid deployment_id FK
        text sha256
        text object_key
        text status
    }
    COMPLIANCE_TASKS {
        uuid id PK
        uuid assessment_id FK
        text article
        text priority
        text status
    }
    AUDIT_EVENTS {
        bigint seq PK
        uuid org_id FK
        text prev_hash
        text entry_hash
    }
```

Note: This schema is a documented migration target; PostgreSQL is not yet provisioned in this workspace.

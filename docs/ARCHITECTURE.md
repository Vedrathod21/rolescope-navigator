# ROLESCOPE NAVIGATOR v2.0.0 — Architecture & Security Guide

**Cloud Dynasty · Enterprise EU AI Act Compliance, Classification & Governance Platform**

## 1. Runtime Architecture

This repository runs as a unified **Node.js 22 / TypeScript** full-stack application served on port `3000` (`0.0.0.0`).

- **`src/rolescope/`** — Deterministic regulatory core (zero external network or LLM calls):
  - `models.ts` — Strongly typed `DeploymentContext`, `ClassificationResult`, `DecisionLogEntry`, `FactConflict`, `MissingFactItem`, `FactSummary`, `ComplianceTaskTemplate`, Markdown/Executive/CSV formatters.
  - `engine.ts` — `RoleScopeEngine` v2.0.0 (`RULE_VERSION = 2026.02-eu-ai-act-1.0`). Evaluates Art. 3(3)–(7), Art. 25 role upgrades, Art. 5 prohibitions, Art. 6(1)+Annex I, Art. 6(2)+Annex III, Art. 6(3) derogation + profiling override, Art. 50 transparency, conflicting facts, missing/unknown facts, rule dependencies, gray-zone boundaries, deployment comparison (`compare()`), and task generation (`generateTasks()`).
  - `legalKnowledge.ts` — Verifiable catalog of Regulation (EU) 2024/1689 provisions linking rules directly to official EUR-Lex texts (`https://eur-lex.europa.eu/eli/reg/2024/1689/oj`), separating enacted law from non-binding operational interpretation.
  - `audit.ts` — `AuditLedger` implementing a SHA-256 hash-chained immutable ledger with live integrity verification (`verifyChain()`).
  - `validation.ts` — Input sanitization (blocks prototype-pollution keys, caps field lengths), safe `http:`/`https:` URL checks, evidence MIME/size allowlists (10 MB cap), and spreadsheet formula-safe CSV escaping.
  - `demoScenarios.ts` — Six benchmark scenarios demonstrating same-model deployment shifts (`Foundation Model X`: API chatbot vs rebranded credit scoring).
- **`server.ts`** — Express REST API + Vite middleware (dev) / static `dist/` hosting (prod) with sliding-window rate limiting and baseline security headers.
- **`src/components/`** — Modular React 18 + Tailwind CSS v4 interface:
  - `DashboardView.tsx`, `WizardView.tsx`, `ClassifierView.tsx`, `CompareView.tsx`, `RiskIntelligenceView.tsx`, `RegistryView.tsx`, `EvidenceView.tsx`, `ActionsView.tsx`, `ReportsView.tsx`, `AuditView.tsx`, `LegalView.tsx`, `PlaybookView.tsx`.

## 2. REST API Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/health` | Product, engine, rule set, and legal catalog versions |
| `GET` | `/api/scenarios` | Benchmark deployment scenarios |
| `GET` | `/api/legal/articles` | Verifiable EU AI Act legal provision catalog |
| `POST` | `/api/classify` | Classify a `DeploymentContext` (returns result + audit Markdown) |
| `POST` | `/api/classify/markdown` | Raw Markdown decision log |
| `POST` | `/api/compare` | Side-by-side comparison & rule-by-rule diff |
| `GET` | `/api/audit` | Tamper-evident audit records + chain verification status |
| `GET` | `/api/audit/verify` | Recompute SHA-256 chain from genesis to head |
| `POST` | `/api/audit` | Append a validated governance audit event |
| `POST` | `/api/evidence/validate` | Validate MIME/size/URL and compute SHA-256 digest |
| `POST` | `/api/reports/executive` | Executive compliance brief (Markdown) |
| `POST` | `/api/reports/csv` | Formula-safe Excel-ready CSV export |

## 3. Safeguards & Data Protection

- Deterministic rules remain the sole classification authority (no probabilistic AI overrides).
- Unknown facts explicitly marked in the Assessment Wizard are never silently coerced to `false`; they trigger `missing_facts` warnings and escalate to human legal review.
- Evidence files are hashed without writing untrusted uploads to server disk.
- CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`).
- Prototype-pollution keys are stripped on all JSON API payloads.
- External links enforce `https://` or `http://` schemes with `rel="noopener noreferrer"`.

## 4. Persistence & Production Next Steps

In the current sandbox runtime:
- Saved deployment snapshots, evidence metadata, wizard drafts, and compliance tasks persist in browser `localStorage`.
- The SHA-256 audit ledger runs in server memory per process instance.

To deploy multi-tenant enterprise production persistence with organisation-level SSO and RBAC:
1. Provision PostgreSQL (Cloud SQL) or Firebase Firestore and swap the storage adapter behind `Registry`, `Evidence`, `Tasks`, and `AuditLedger`.
2. Enable OIDC / Firebase Authentication with organisation-scoped access checks on every API endpoint.
3. Add encrypted object storage (GCS / S3) for evidence file binaries referenced by the verified SHA-256 checksums.

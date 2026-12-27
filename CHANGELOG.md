# Changelog

All notable changes to **ROLESCOPE NAVIGATOR** are documented here.

## [2.0.0] — Enterprise Governance Platform Upgrade

### Added
- **Deterministic Engine Enhancements**: Rule versioning (`2026.02-eu-ai-act-1.0`), dependency graph (`RULE_DEPENDENCIES`), fact-conflict detection (`C-01`–`C-05`), explicit missing/unknown fact handling (never silently coerced to `false`), gray-zone detector, side-by-side `compare()`, and compliance task template generation.
- **Legal Intelligence Catalog**: Authoritative Regulation (EU) 2024/1689 provisions linking to EUR-Lex, separating `enacted_law` from `interpretation`.
- **Server-Side Binary Report Exports**: Genuine Office Open XML (`.docx`) and PDF (`.pdf`) generation via `docx` and `pdfkit` for single deployments and consolidated master reports.
- **Tamper-Evident Audit Ledger**: SHA-256 hash-chained ledger with live integrity verification (`GET /api/audit/verify`).
- **Workspace Enterprise Views**: Assessment Wizard, Risk Intelligence (heatmap + what-if simulator + gap analysis), Evidence Library with server-side SHA-256 validation, Compliance Action Center, Interactive Regulatory Knowledge Graph, Organisation Management & workspace scoping, RBAC Permission Matrix preview, Global Search (`Cmd/Ctrl+K`), Registry Snapshot Comparison, and System Settings with JSON backup/restore.
- **Automated Test Suite**: 20 deterministic unit tests (`tests/test_engine.ts`) plus 11 HTTP API, security, and binary report integration tests (`tests/test_api.ts`).
- **Documentation Suite**: Architecture, API Reference, Security Guide, Testing Guide, Deployment Guide, User Guide, Migration Guide, and Consolidated Master Report.

## [1.0.0] — Initial Python Import Migration
- Migrated original `Vedrathod21/rolescope-navigator` Python classification engine (`R-01`–`R-08`, `R-G1`, `K-01`–`K-07`), demo scenarios, and unit tests to TypeScript / Node.js 22 / Express + React 18 / Vite 6 / Tailwind CSS v4.

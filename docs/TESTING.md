# Testing Guide

## Commands
- `npm test` — Runs unit tests (`tests/test_engine.ts`) followed by HTTP API, security, and report generation tests (`tests/test_api.ts`).
- `npm run lint` — Runs strict TypeScript type-checking (`tsc --noEmit`).
- `npm run build` — Compiles the Vite frontend (`dist/`) and Express server (`dist-server/`).

## Test Coverage
### Unit Suite (`tests/test_engine.ts`)
- All 11 original ported classification rules (`R-01`–`R-08`, `R-G1`, `K-01`–`K-07`).
- Deployment comparison diff, gray-zone detection, rule versioning and dependency metadata.
- Contradictory fact detection (`C-01`, `C-03`) and explicit unknown-field handling (never silently treated as `false`).
- Task template generation, SHA-256 audit ledger verification & tamper detection, URL/CSV/legal catalog checks.

### API Integration & Security Suite (`tests/test_api.ts`)
- Ephemeral localhost server bound via `createApiApp()` so tests execute the real Express routing stack without leaving stray processes.
- Health check & security headers (`nosniff`, `no-referrer`, no `x-powered-by`).
- Legal catalog integrity (EUR-Lex URLs).
- Classification, comparison, prototype-pollution stripping, and malformed JSON (`400`) handling.
- Evidence validation rejecting invalid MIME types, oversized payloads, and `javascript:` URLs while computing real SHA-256 digests for valid uploads.
- CSV formula-injection mitigation.
- Binary DOCX (`PK` ZIP header) and PDF (`%PDF` header) validation for both single-deployment and master reports.
- Organisation-scoped audit ledger query and chain verification.

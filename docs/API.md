# API Reference — ROLESCOPE NAVIGATOR v2.0.0

All API routes are mounted under `/api` with JSON body limit `2mb`, per-IP sliding-window rate limiting (`120 req/min` default), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `x-powered-by` disabled.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Engine, rule set, legal catalog versions, and audit persistence mode |
| `GET` | `/api/openapi.json` | Machine-readable OpenAPI 3.0.3 API specification |
| `GET` | `/api/scenarios` | Benchmark demo deployment scenarios |
| `GET` | `/api/legal/articles` | Regulation (EU) 2024/1689 legal knowledge catalog |
| `POST` | `/api/classify` | Classify a `DeploymentContext`; returns structured result + Markdown log |
| `POST` | `/api/classify/markdown` | Classify and return raw `text/markdown` decision log |
| `POST` | `/api/compare` | Compare `{ deploymentA, deploymentB }` with rule-by-rule diff |
| `GET` | `/api/audit` | Query audit records (`?limit=100&organisation=...`) + chain verification |
| `GET` | `/api/audit/verify` | Re-verify SHA-256 hash chain across stored audit records |
| `POST` | `/api/audit` | Append a validated governance audit event |
| `POST` | `/api/evidence/validate` | Validate MIME/size/URL and return SHA-256 digest (does not store raw files) |
| `POST` | `/api/reports/executive` | Generate Executive Brief Markdown + classification result |
| `POST` | `/api/reports/risk` | Generate portfolio risk distribution, Annex III exposure, and gap summary JSON |
| `POST` | `/api/reports/csv` | Export formula-safe CSV for `{ results: DeploymentContext[] }` |
| `POST` | `/api/reports/docx` | Generate downloadable `.docx` report for `{ context, evidence? }` |
| `POST` | `/api/reports/pdf` | Generate downloadable `.pdf` report for `{ context, evidence? }` |
| `POST` | `/api/reports/master/docx` | Generate consolidated portfolio Master Report (`.docx`) |
| `POST` | `/api/reports/master/pdf` | Generate consolidated portfolio Master Report (`.pdf`) |
| `GET` | `/api/deliverables/:filename` | Download allowlisted pre-generated benchmark DOCX/PDF deliverable |

Every response includes an `X-Request-Id` correlation header. Set `STRUCTURED_LOGS=true` to emit JSON access logs without request bodies or secrets.

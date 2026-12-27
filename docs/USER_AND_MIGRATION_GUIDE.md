# User & Migration Guides

## Quick Start Workflow
1. **Dashboard**: Review portfolio KPIs, risk distribution, pending legal reviews, and Annex III exposure.
2. **Assessment Wizard / Classifier**: Capture deployment facts using tri-state (`Yes` / `No` / `Unknown`) controls. Explicitly unknown facts trigger human legal review instead of silently defaulting to `false`.
3. **Compare**: Select any two deployments (or two saved versions of the same system from Registry) to view rule-by-rule shifts.
4. **Evidence & Actions**: Register supporting document hashes (SHA-256) and generate article-linked compliance tasks.
5. **Reports**: Download genuine `.docx` or `.pdf` reports for single deployments or the consolidated portfolio master report, plus Markdown logs, CSV registers, and JSON audit bundles.
6. **Knowledge Graph**: Explore interactive links between EU AI Act roles, deterministic rules, statutory provisions, and risk outcomes.
7. **Workspace Governance**: Scope views by organisation entity, review workspace RBAC permissions, search globally with `Cmd/Ctrl+K`, and export/import full JSON workspace backups in Settings.

## Migration Guide (v1.0.0 Python → v2.0.0 Node.js/TypeScript)
- Legacy Python modules (`src/rolescope/*.py`, `examples/demo.py`, `tests/test_engine.py`, `requirements.txt`) were faithfully ported to TypeScript (`src/rolescope/*.ts`) and retired after verifying all 11 original test cases passed.
- The original `RoleScopeEngine` rule IDs (`R-01`–`R-08`, `R-G1`, `K-01`–`K-07`) and `DeploymentContext` fields remain backward-compatible.
- New optional fields (`model_family`, `unknown_fields`, `evidence_ids`) default safely when omitted so existing v1.0.0 JSON payloads continue to classify accurately.

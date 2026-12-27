/**
 * ROLESCOPE NAVIGATOR — Vercel Serverless Function Entrypoint
 * Exports the Express application directly (no app.listen()).
 * Uses /tmp/rolescope-data on Vercel's read-only serverless filesystem.
 */

import os from "node:os";
import path from "node:path";
import { createApiApp } from "../src/server/createApp.js";

const baseDataDir =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "rolescope-data")
    : path.resolve(process.cwd(), "data");

const auditLogPath =
  process.env.AUDIT_LOG_PATH || path.join(baseDataDir, "audit-ledger.jsonl");
const workspaceStorePath =
  process.env.WORKSPACE_STORE_PATH || path.join(baseDataDir, "workspace-store.json");
const vaultDir =
  process.env.EVIDENCE_VAULT_DIR || path.join(baseDataDir, "vault");

const { app } = createApiApp({
  auditLogPath,
  workspaceStorePath,
  vaultDir,
});

export default app;

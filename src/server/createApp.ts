/**
 * ROLESCOPE NAVIGATOR — Express Application Factory
 * Extracted so server.ts and automated HTTP integration tests execute
 * the exact same routing, validation, rate limiting, and report handlers.
 */

import express, { type NextFunction, type Request, type Response } from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  ALLOWED_EVIDENCE_MIME_TYPES,
  AuditLedger,
  BRAND,
  DEMO_SCENARIOS,
  LEGAL_CATALOG_VERSION,
  LEGAL_PROVISIONS,
  MAX_EVIDENCE_BYTES,
  PRODUCT,
  RULE_VERSION,
  RoleScopeEngine,
  VERSION,
  formatDecisionLogMarkdown,
  formatExecutiveReportMarkdown,
  formatRegistryCsv,
  generateDeploymentDocx,
  generateDeploymentPdf,
  generateMasterDocx,
  generateMasterPdf,
  isSafeHttpUrl,
  sanitizePlainObject,
  type ClassificationResult,
  type ReportEvidenceRef,
} from "../rolescope/index.js";
import { buildOpenApiSpec } from "./openapi.js";
import {
  AuthService,
  type AuthenticatedRequest,
  ROLE_PERMISSIONS,
  hashPassword,
  hasPermission,
  isValidRole,
  verifyPassword,
} from "./auth.js";
import {
  WorkspaceStore,
  toSafeUser,
  type StoreWorkspaceRole,
} from "./store.js";
import { EncryptedEvidenceVault } from "./vault.js";

export interface AppOptions {
  rateLimitPerMinute?: number;
  auditLogPath?: string;
  workspaceStorePath?: string;
  vaultDir?: string;
}

const DELIVERABLE_FILES: Record<string, string> = {
  "rolescope-navigator-infinity-dynasty-report.docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "rolescope-navigator-infinity-dynasty-report.pdf": "application/pdf",
};

function safeSlug(raw: string | undefined | null, fallback = "deployment"): string {
  const slug = (raw ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || fallback;
}

function sanitizeEvidenceRefs(raw: unknown): ReportEvidenceRef[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 50).map((item) => {
    const obj = item && typeof item === "object" && !Array.isArray(item)
      ? (item as Record<string, unknown>)
      : {};
    return {
      title: typeof obj.title === "string" ? obj.title.slice(0, 160) : "Untitled Evidence",
      category: typeof obj.category === "string" ? obj.category.slice(0, 60) : undefined,
      filename: typeof obj.filename === "string" ? obj.filename.slice(0, 200) : undefined,
      sha256: typeof obj.sha256 === "string" ? obj.sha256.slice(0, 128) : undefined,
      status: typeof obj.status === "string" ? obj.status.slice(0, 32) : undefined,
    };
  });
}

export function createApiApp(options: AppOptions = {}) {
  const app = express();
  const engine = new RoleScopeEngine();
  const auditLedger = new AuditLedger({ persistPath: options.auditLogPath });
  const store = new WorkspaceStore(options.workspaceStorePath);
  const auth = new AuthService(store);
  const vault = new EncryptedEvidenceVault(
    options.vaultDir ?? path.resolve(process.cwd(), "data", "vault")
  );

  // Seed genesis system audit event only when starting an empty ledger
  if (auditLedger.getAll(1).length === 0) {
    auditLedger.append({
      action: "engine.initialized",
      actor: "system",
      organisation: BRAND,
      entity_type: "system",
      entity_id: `engine-v${VERSION}`,
      summary: `Initialized ROLESCOPE NAVIGATOR v${VERSION} with rule set v${RULE_VERSION}.`,
      engine_version: VERSION,
      rule_version: RULE_VERSION,
    });
  }

  // Per-IP sliding-window rate limiter
  const rateBuckets = new Map<string, number[]>();
  const rateLimit = options.rateLimitPerMinute ?? 120;
  const rateWindowMs = 60_000;

  function apiRateLimiter(req: Request, res: Response, next: NextFunction) {
    const key = req.ip || "local";
    const now = Date.now();
    const hits = (rateBuckets.get(key) ?? []).filter(
      (ts) => now - ts < rateWindowMs
    );
    if (hits.length >= rateLimit) {
      res.status(429).json({ error: "Rate limit exceeded. Please retry shortly." });
      return;
    }
    hits.push(now);
    rateBuckets.set(key, hits);
    next();
  }

  app.disable("x-powered-by");
  if (process.env.VERCEL === "1" || process.env.TRUST_PROXY === "true") {
    app.set("trust proxy", 1);
  }
  app.use("/api/vault/upload", express.json({ limit: "14mb" }));
  app.use(express.json({ limit: "2mb" }));

  // Handle malformed JSON payloads cleanly
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === "object" && "status" in err && (err as { status?: number }).status === 400) {
      res.status(400).json({ error: "Malformed JSON request payload." });
      return;
    }
    next(err);
  });

  // Baseline security headers (iframe-safe) + correlation ID
  app.use((req: Request, res: Response, next: NextFunction) => {
    const reqId = crypto.randomUUID();
    res.setHeader("X-Request-Id", reqId);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");

    if (req.path.startsWith("/api/") && process.env.NODE_ENV !== "test") {
      const start = Date.now();
      res.on("finish", () => {
        if (process.env.STRUCTURED_LOGS === "true") {
          console.log(
            JSON.stringify({
              level: "info",
              request_id: reqId,
              method: req.method,
              path: req.path,
              status: res.statusCode,
              duration_ms: Date.now() - start,
            })
          );
        }
      });
    }
    next();
  });

  app.use("/api", apiRateLimiter);

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      product: PRODUCT,
      brand: BRAND,
      version: VERSION,
      rule_version: RULE_VERSION,
      legal_catalog_version: LEGAL_CATALOG_VERSION,
      audit_storage: auditLedger.isPersistent() ? "append_only_jsonl" : "in_memory",
      workspace_store_mode: store.getStoreMode(),
      vault_key_mode: vault.getKeyMode(),
      auth_configured: auth.isConfigured(),
      runtime_environment:
        process.env.VERCEL === "1" ? "vercel_serverless" : "node_server",
    });
  });

  app.get("/api/openapi.json", (_req: Request, res: Response) => {
    res.json(buildOpenApiSpec());
  });

  app.post("/api/reports/risk", (req: Request, res: Response) => {
    const body =
      req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? (req.body as { contexts?: unknown })
        : {};
    const rawList = Array.isArray(body.contexts) ? body.contexts.slice(0, 200) : [];
    const results: ClassificationResult[] = rawList.map((item) =>
      engine.classify(sanitizePlainObject(item))
    );

    const byRisk: Record<string, number> = {};
    const byRole: Record<string, number> = {};
    const annexIIIExposure: Record<string, number> = {};
    let totalConflicts = 0;
    let totalMissingFacts = 0;
    let legalReviewCount = 0;
    let upgradeCount = 0;

    for (const r of results) {
      byRisk[r.risk.risk_tier] = (byRisk[r.risk.risk_tier] ?? 0) + 1;
      byRole[r.role.primary_role] = (byRole[r.role.primary_role] ?? 0) + 1;
      for (const area of r.risk.annex_iii_areas) {
        annexIIIExposure[area] = (annexIIIExposure[area] ?? 0) + 1;
      }
      totalConflicts += r.conflicts.length;
      totalMissingFacts += r.missing_facts.length;
      if (r.requires_human_legal_review) legalReviewCount += 1;
      if (r.role.role_upgrade_triggered) upgradeCount += 1;
    }

    res.json({
      generated_at: new Date().toISOString(),
      engine_version: VERSION,
      rule_version: RULE_VERSION,
      total_deployments: results.length,
      by_risk_tier: byRisk,
      by_primary_role: byRole,
      annex_iii_exposure: annexIIIExposure,
      total_conflicts: totalConflicts,
      total_missing_facts: totalMissingFacts,
      requires_legal_review_count: legalReviewCount,
      art_25_upgrade_count: upgradeCount,
    });
  });

  app.get("/api/deliverables/:filename", (req: Request, res: Response) => {
    const requested = req.params.filename;
    const mimeType = Object.prototype.hasOwnProperty.call(DELIVERABLE_FILES, requested)
      ? DELIVERABLE_FILES[requested]
      : null;
    if (!mimeType) {
      res.status(404).json({ error: "Deliverable file not found." });
      return;
    }
    const baseDir = path.resolve(process.cwd(), "docs", "deliverables");
    const target = path.resolve(baseDir, path.basename(requested));
    if (!target.startsWith(`${baseDir}${path.sep}`) || !fs.existsSync(target)) {
      res.status(404).json({ error: "Deliverable has not been generated yet." });
      return;
    }
    res
      .type(mimeType)
      .setHeader("Content-Disposition", `attachment; filename="${path.basename(requested)}"`)
      .sendFile(target);
  });

  app.get("/api/scenarios", (_req: Request, res: Response) => {
    res.json({ scenarios: DEMO_SCENARIOS });
  });

  app.get("/api/legal/articles", (_req: Request, res: Response) => {
    res.json({
      catalog_version: LEGAL_CATALOG_VERSION,
      regulation: "Regulation (EU) 2024/1689",
      provisions: LEGAL_PROVISIONS,
    });
  });

  app.post("/api/classify", (req: Request, res: Response) => {
    const safeInput = sanitizePlainObject(req.body);
    const result = engine.classify(safeInput);
    const markdown = formatDecisionLogMarkdown(result);

    auditLedger.append({
      action: "deployment.classified",
      actor: result.system_name ? String(safeInput.assessor || "assessor") : "assessor",
      organisation: result.organisation_name || "Unspecified",
      entity_type: "classification",
      entity_id: result.result_id,
      summary: `Classified "${result.system_name || "Untitled"}" as ${result.role.primary_role} / ${result.risk.risk_tier} (${result.conflicts.length} conflict(s), ${result.missing_facts.length} missing fact(s)).`,
      engine_version: VERSION,
      rule_version: RULE_VERSION,
    });

    res.json({ result, markdown });
  });

  app.post("/api/classify/markdown", (req: Request, res: Response) => {
    const safeInput = sanitizePlainObject(req.body);
    const result = engine.classify(safeInput);
    const markdown = formatDecisionLogMarkdown(result);
    res.type("text/markdown; charset=utf-8").send(markdown);
  });

  app.post("/api/compare", (req: Request, res: Response) => {
    const body =
      req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? (req.body as { deploymentA?: unknown; deploymentB?: unknown })
        : {};
    const inputA = sanitizePlainObject(body.deploymentA);
    const inputB = sanitizePlainObject(body.deploymentB);
    const comparison = engine.compare(inputA, inputB);

    auditLedger.append({
      action: "deployment.compared",
      actor: "assessor",
      organisation:
        comparison.deployment_b.organisation_name ||
        comparison.deployment_a.organisation_name ||
        "Unspecified",
      entity_type: "comparison",
      entity_id: `${comparison.deployment_a.result_id.slice(0, 8)}:${comparison.deployment_b.result_id.slice(0, 8)}`,
      summary: `Compared "${comparison.deployment_a.system_name || "A"}" (${comparison.deployment_a.role.primary_role}/${comparison.deployment_a.risk.risk_tier}) vs "${comparison.deployment_b.system_name || "B"}" (${comparison.deployment_b.role.primary_role}/${comparison.deployment_b.risk.risk_tier}).`,
      engine_version: VERSION,
      rule_version: RULE_VERSION,
    });

    res.json(comparison);
  });

  app.get("/api/audit", (req: Request, res: Response) => {
    const limitParam = Number(req.query.limit) || 100;
    const orgFilter =
      typeof req.query.organisation === "string"
        ? req.query.organisation.trim().toLowerCase()
        : "";
    let records = auditLedger.getAll(limitParam);
    if (orgFilter) {
      records = records.filter(
        (r) =>
          r.organisation.toLowerCase() === orgFilter ||
          r.entity_type === "system"
      );
    }
    const verification = auditLedger.verifyChain();
    res.json({ records, verification });
  });

  app.get("/api/audit/verify", (_req: Request, res: Response) => {
    res.json(auditLedger.verifyChain());
  });

  app.post("/api/audit", (req: Request, res: Response) => {
    const safe = sanitizePlainObject(req.body);
    const action = typeof safe.action === "string" ? safe.action.trim() : "";
    const summary = typeof safe.summary === "string" ? safe.summary.trim() : "";
    const entityId =
      typeof safe.entity_id === "string" ? safe.entity_id.trim() : "general";
    const entityType =
      safe.entity_type === "classification" ||
      safe.entity_type === "comparison" ||
      safe.entity_type === "evidence" ||
      safe.entity_type === "task" ||
      safe.entity_type === "system"
        ? safe.entity_type
        : "system";

    if (!action || !summary) {
      res.status(400).json({ error: "Both action and summary are required." });
      return;
    }

    const record = auditLedger.append({
      action,
      actor: typeof safe.actor === "string" ? safe.actor : "assessor",
      organisation:
        typeof safe.organisation === "string" ? safe.organisation : "Unspecified",
      entity_type: entityType,
      entity_id: entityId,
      summary,
      engine_version: VERSION,
      rule_version: RULE_VERSION,
    });

    res.status(201).json({ record });
  });

  app.post("/api/evidence/validate", (req: Request, res: Response) => {
    const body =
      req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 160) : "";
    const filename =
      typeof body.filename === "string" ? body.filename.trim().slice(0, 200) : "";
    const mimeType =
      typeof body.mime_type === "string" ? body.mime_type.trim() : "";
    const sizeBytes = Number(body.size_bytes) || 0;
    const externalUrl =
      typeof body.external_url === "string" ? body.external_url.trim() : "";
    const contentBase64 =
      typeof body.content_base64 === "string" ? body.content_base64 : "";

    if (!title) {
      res.status(400).json({ error: "Evidence title is required." });
      return;
    }
    if (sizeBytes < 0 || sizeBytes > MAX_EVIDENCE_BYTES) {
      res.status(400).json({
        error: `File exceeds the ${MAX_EVIDENCE_BYTES / (1024 * 1024)} MB upload limit.`,
      });
      return;
    }
    if (mimeType && !ALLOWED_EVIDENCE_MIME_TYPES.has(mimeType)) {
      res.status(400).json({
        error:
          "Unsupported file type. Allowed: PDF, DOCX, XLSX, TXT, MD, CSV, JSON, PNG, JPEG.",
      });
      return;
    }
    if (externalUrl && !isSafeHttpUrl(externalUrl)) {
      res.status(400).json({
        error: "Evidence URL must use http:// or https://.",
      });
      return;
    }

    let sha256: string;
    if (contentBase64) {
      const buf = Buffer.from(contentBase64.slice(0, 2_000_000), "base64");
      sha256 = crypto.createHash("sha256").update(buf).digest("hex");
    } else {
      sha256 = crypto
        .createHash("sha256")
        .update(`${title}|${filename}|${sizeBytes}|${externalUrl}`)
        .digest("hex");
    }

    auditLedger.append({
      action: "evidence.registered",
      actor: typeof body.uploaded_by === "string" ? body.uploaded_by.slice(0, 100) : "assessor",
      organisation:
        typeof body.organisation === "string" ? body.organisation.slice(0, 120) : "Unspecified",
      entity_type: "evidence",
      entity_id: sha256.slice(0, 12),
      summary: `Validated evidence "${title}" (${filename || externalUrl || "metadata record"}), SHA-256 ${sha256.slice(0, 12)}…`,
      engine_version: VERSION,
      rule_version: RULE_VERSION,
    });

    res.json({
      valid: true,
      sha256,
      validated_at: new Date().toISOString(),
    });
  });

  app.post("/api/reports/executive", (req: Request, res: Response) => {
    const safeInput = sanitizePlainObject(req.body);
    const result = engine.classify(safeInput);
    const markdown = formatExecutiveReportMarkdown(result);
    res.json({ result, markdown });
  });

  app.post("/api/reports/csv", (req: Request, res: Response) => {
    const body =
      req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? (req.body as { results?: unknown })
        : {};
    const rawList = Array.isArray(body.results) ? body.results.slice(0, 200) : [];
    const results: ClassificationResult[] = rawList.map((item) => {
      const obj = sanitizePlainObject(item);
      return engine.classify(obj);
    });
    const csv = formatRegistryCsv(results);
    res
      .type("text/csv; charset=utf-8")
      .setHeader(
        "Content-Disposition",
        'attachment; filename="rolescope-deployments-report.csv"'
      )
      .send(csv);
  });

  app.post("/api/reports/docx", async (req: Request, res: Response) => {
    try {
      const body =
        req.body && typeof req.body === "object" && !Array.isArray(req.body)
          ? (req.body as { context?: unknown; evidence?: unknown })
          : {};
      const ctx = sanitizePlainObject(body.context ?? req.body);
      const result = engine.classify(ctx);
      const evidence = sanitizeEvidenceRefs(body.evidence);
      const chain = auditLedger.verifyChain();

      const buf = await generateDeploymentDocx({
        result,
        evidence,
        audit_summary: {
          total_records: chain.total_records,
          chain_valid: chain.valid,
        },
      });

      auditLedger.append({
        action: "report.docx_exported",
        actor: "assessor",
        organisation: result.organisation_name || "Unspecified",
        entity_type: "classification",
        entity_id: result.result_id,
        summary: `Exported DOCX report for "${result.system_name || "Untitled"}" (${buf.length} bytes).`,
        engine_version: VERSION,
        rule_version: RULE_VERSION,
      });

      const filename = `rolescope-${safeSlug(result.system_name)}-report.docx`;
      res
        .type(
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
        .setHeader("Content-Disposition", `attachment; filename="${filename}"`)
        .send(buf);
    } catch (err) {
      console.error("DOCX generation error:", err);
      res.status(500).json({ error: "Failed to generate DOCX report." });
    }
  });

  app.post("/api/reports/pdf", async (req: Request, res: Response) => {
    try {
      const body =
        req.body && typeof req.body === "object" && !Array.isArray(req.body)
          ? (req.body as { context?: unknown; evidence?: unknown })
          : {};
      const ctx = sanitizePlainObject(body.context ?? req.body);
      const result = engine.classify(ctx);
      const evidence = sanitizeEvidenceRefs(body.evidence);
      const chain = auditLedger.verifyChain();

      const buf = await generateDeploymentPdf({
        result,
        evidence,
        audit_summary: {
          total_records: chain.total_records,
          chain_valid: chain.valid,
        },
      });

      auditLedger.append({
        action: "report.pdf_exported",
        actor: "assessor",
        organisation: result.organisation_name || "Unspecified",
        entity_type: "classification",
        entity_id: result.result_id,
        summary: `Exported PDF report for "${result.system_name || "Untitled"}" (${buf.length} bytes).`,
        engine_version: VERSION,
        rule_version: RULE_VERSION,
      });

      const filename = `rolescope-${safeSlug(result.system_name)}-report.pdf`;
      res
        .type("application/pdf")
        .setHeader("Content-Disposition", `attachment; filename="${filename}"`)
        .send(buf);
    } catch (err) {
      console.error("PDF generation error:", err);
      res.status(500).json({ error: "Failed to generate PDF report." });
    }
  });

  app.post("/api/reports/master/docx", async (req: Request, res: Response) => {
    try {
      const body =
        req.body && typeof req.body === "object" && !Array.isArray(req.body)
          ? (req.body as {
              contexts?: unknown;
              organisation_scope?: unknown;
              evidence_count?: unknown;
              open_tasks_count?: unknown;
            })
          : {};
      const rawList = Array.isArray(body.contexts) ? body.contexts.slice(0, 150) : [];
      const deployments = rawList.map((item) =>
        engine.classify(sanitizePlainObject(item))
      );
      const chain = auditLedger.verifyChain();
      const orgScope =
        typeof body.organisation_scope === "string"
          ? body.organisation_scope.slice(0, 120)
          : undefined;

      const buf = await generateMasterDocx({
        organisation_scope: orgScope,
        deployments,
        evidence_count: Math.max(0, Number(body.evidence_count) || 0),
        open_tasks_count: Math.max(0, Number(body.open_tasks_count) || 0),
        audit_summary: {
          total_records: chain.total_records,
          chain_valid: chain.valid,
        },
      });

      auditLedger.append({
        action: "report.master_docx_exported",
        actor: "assessor",
        organisation: orgScope || "All Organisations",
        entity_type: "system",
        entity_id: `master-${deployments.length}`,
        summary: `Exported consolidated Master Report DOCX (${deployments.length} deployments, ${buf.length} bytes).`,
        engine_version: VERSION,
        rule_version: RULE_VERSION,
      });

      res
        .type(
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
        .setHeader(
          "Content-Disposition",
          'attachment; filename="rolescope-navigator-master-report.docx"'
        )
        .send(buf);
    } catch (err) {
      console.error("Master DOCX generation error:", err);
      res.status(500).json({ error: "Failed to generate master DOCX report." });
    }
  });

  app.post("/api/reports/master/pdf", async (req: Request, res: Response) => {
    try {
      const body =
        req.body && typeof req.body === "object" && !Array.isArray(req.body)
          ? (req.body as {
              contexts?: unknown;
              organisation_scope?: unknown;
              evidence_count?: unknown;
              open_tasks_count?: unknown;
            })
          : {};
      const rawList = Array.isArray(body.contexts) ? body.contexts.slice(0, 150) : [];
      const deployments = rawList.map((item) =>
        engine.classify(sanitizePlainObject(item))
      );
      const chain = auditLedger.verifyChain();
      const orgScope =
        typeof body.organisation_scope === "string"
          ? body.organisation_scope.slice(0, 120)
          : undefined;

      const buf = await generateMasterPdf({
        organisation_scope: orgScope,
        deployments,
        evidence_count: Math.max(0, Number(body.evidence_count) || 0),
        open_tasks_count: Math.max(0, Number(body.open_tasks_count) || 0),
        audit_summary: {
          total_records: chain.total_records,
          chain_valid: chain.valid,
        },
      });

      auditLedger.append({
        action: "report.master_pdf_exported",
        actor: "assessor",
        organisation: orgScope || "All Organisations",
        entity_type: "system",
        entity_id: `master-${deployments.length}`,
        summary: `Exported consolidated Master Report PDF (${deployments.length} deployments, ${buf.length} bytes).`,
        engine_version: VERSION,
        rule_version: RULE_VERSION,
      });

      res
        .type("application/pdf")
        .setHeader(
          "Content-Disposition",
          'attachment; filename="rolescope-navigator-master-report.pdf"'
        )
        .send(buf);
    } catch (err) {
      console.error("Master PDF generation error:", err);
      res.status(500).json({ error: "Failed to generate master PDF report." });
    }
  });

  // =========================================================================
  // AUTHENTICATION, FIRST-RUN ADMIN SETUP & RBAC
  // =========================================================================

  app.get("/api/auth/status", (_req: Request, res: Response) => {
    res.json({
      configured: auth.isConfigured(),
      has_env_passcode: auth.hasEnvPasscode(),
      admin_claimed_at: store.getAdminClaimedAt(),
      store_mode: store.getStoreMode(),
      vault_key_mode: vault.getKeyMode(),
    });
  });

  app.post("/api/auth/bootstrap", (req: Request, res: Response) => {
    if (auth.hasEnvPasscode() || store.getAdminCredentialHash()) {
      res.status(409).json({
        error: "Administrator setup has already been completed.",
      });
      return;
    }

    const body = sanitizePlainObject(req.body);
    const orgName = typeof body.org_name === "string" ? body.org_name.trim() : "";
    const adminName = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!orgName || !adminName || !email || !email.includes("@")) {
      res.status(400).json({
        error: "Organisation name, admin name, and a valid email are required.",
      });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({
        error: "Admin password must be at least 8 characters.",
      });
      return;
    }

    try {
      const passwordHash = hashPassword(password);
      const { organisation, user } = store.claimInitialAdmin({
        orgName,
        jurisdiction: typeof body.jurisdiction === "string" ? body.jurisdiction : "EU",
        sector: typeof body.sector === "string" ? body.sector : "Enterprise",
        adminName,
        adminEmail: email,
        passwordHash,
      });
      const safeUser = toSafeUser(user);
      const session = auth.createSession(safeUser, false);

      auditLedger.append({
        action: "auth.admin_claimed",
        actor: safeUser.email,
        organisation: organisation.name,
        entity_type: "system",
        entity_id: safeUser.id,
        summary: `Initial workspace administrator claimed for organisation "${organisation.name}".`,
        engine_version: VERSION,
        rule_version: RULE_VERSION,
      });

      res.status(201).json({
        token: session.token,
        user: safeUser,
        permissions: Array.from(ROLE_PERMISSIONS[safeUser.role]),
        organisation,
      });
    } catch {
      res.status(409).json({
        error: "Administrator setup has already been completed.",
      });
    }
  });

  app.post("/api/auth/login", (req: Request, res: Response) => {
    const body = sanitizePlainObject(req.body);
    const passcode = typeof body.passcode === "string" ? body.passcode : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    // Option 1: Environment ADMIN_PASSCODE override (always takes precedence when set)
    if (passcode && auth.hasEnvPasscode()) {
      if (!auth.verifyEnvPasscode(passcode)) {
        res.status(401).json({ error: "Invalid credentials." });
        return;
      }
      let orgs = store.listOrganisations();
      if (orgs.length === 0) {
        orgs = [
          store.createOrganisation({
            name: BRAND,
            jurisdiction: "EU",
            sector: "Governance",
          }),
        ];
      }
      const primaryOrg = orgs[0];
      const platformUser = {
        id: "env-admin",
        org_id: primaryOrg.id,
        organisation_name: primaryOrg.name,
        name: "Platform Administrator",
        email: "admin@platform.local",
        role: "org_admin" as StoreWorkspaceRole,
        active: true,
        created_at: primaryOrg.created_at,
      };
      const session = auth.createSession(platformUser, true);
      auditLedger.append({
        action: "auth.login",
        actor: platformUser.email,
        organisation: primaryOrg.name,
        entity_type: "system",
        entity_id: platformUser.id,
        summary: "Platform administrator signed in via configured passcode.",
        engine_version: VERSION,
        rule_version: RULE_VERSION,
      });
      res.json({
        token: session.token,
        user: platformUser,
        permissions: Array.from(ROLE_PERMISSIONS.org_admin),
        is_env_admin: true,
      });
      return;
    }

    // Option 2: Standard email + password (scrypt)
    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required." });
      return;
    }
    const storedUser = store.findUserByEmail(email);
    if (!storedUser || !storedUser.active || !verifyPassword(password, storedUser.password_hash)) {
      res.status(401).json({ error: "Invalid credentials." });
      return;
    }
    const safeUser = toSafeUser(storedUser);
    const session = auth.createSession(safeUser, false);
    auditLedger.append({
      action: "auth.login",
      actor: safeUser.email,
      organisation: safeUser.organisation_name,
      entity_type: "system",
      entity_id: safeUser.id,
      summary: `User signed in (${safeUser.role}).`,
      engine_version: VERSION,
      rule_version: RULE_VERSION,
    });
    res.json({
      token: session.token,
      user: safeUser,
      permissions: Array.from(ROLE_PERMISSIONS[safeUser.role]),
      is_env_admin: false,
    });
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    const token = auth.extractBearerToken(req);
    auth.revokeSession(token);
    res.json({ ok: true });
  });

  app.get("/api/auth/me", auth.requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const session = req.auth!;
    res.json({
      user: session.user,
      permissions: Array.from(ROLE_PERMISSIONS[session.user.role]),
      is_env_admin: session.is_env_admin,
      expires_at: new Date(session.expires_at).toISOString(),
    });
  });

  app.get(
    "/api/auth/users",
    auth.requireAuth,
    auth.requirePermission("manage_org"),
    (req: AuthenticatedRequest, res: Response) => {
      const session = req.auth!;
      const requestedOrg =
        typeof req.query.org_id === "string" ? req.query.org_id.trim() : "";
      if (session.is_env_admin && !requestedOrg) {
        res.json({ users: store.listAllUsers() });
        return;
      }
      const orgScope = auth.resolveOrgScope(session, requestedOrg);
      if (!orgScope) {
        res.status(403).json({ error: "Access denied for the requested organisation." });
        return;
      }
      res.json({ users: store.listUsersByOrg(orgScope) });
    }
  );

  app.post(
    "/api/auth/users",
    auth.requireAuth,
    auth.requirePermission("manage_org"),
    (req: AuthenticatedRequest, res: Response) => {
      const session = req.auth!;
      const body = sanitizePlainObject(req.body);
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const password = typeof body.password === "string" ? body.password : "";
      const role = body.role;
      const requestedOrgId =
        typeof body.org_id === "string" ? body.org_id.trim() : "";

      if (!name || !email || !email.includes("@")) {
        res.status(400).json({ error: "Valid name and email are required." });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: "Password must be at least 8 characters." });
        return;
      }
      if (!isValidRole(role)) {
        res.status(400).json({ error: "Invalid workspace role specified." });
        return;
      }

      const orgScope = auth.resolveOrgScope(session, requestedOrgId);
      if (!orgScope) {
        res.status(403).json({ error: "Cannot provision users in another organisation." });
        return;
      }
      const targetOrg = store.getOrganisationById(orgScope);
      if (!targetOrg) {
        res.status(404).json({ error: "Target organisation not found." });
        return;
      }

      try {
        const created = store.createUser({
          org_id: targetOrg.id,
          organisation_name: targetOrg.name,
          name,
          email,
          role,
          password_hash: hashPassword(password),
        });
        const safeUser = toSafeUser(created);
        auditLedger.append({
          action: "auth.user_created",
          actor: session.user.email,
          organisation: targetOrg.name,
          entity_type: "system",
          entity_id: safeUser.id,
          summary: `Created workspace member "${safeUser.name}" (${safeUser.role}).`,
          engine_version: VERSION,
          rule_version: RULE_VERSION,
        });
        res.status(201).json({ user: safeUser });
      } catch (err) {
        if (err instanceof Error && err.message === "EMAIL_EXISTS") {
          res.status(409).json({ error: "A user with that email already exists." });
          return;
        }
        res.status(500).json({ error: "Unable to create user." });
      }
    }
  );

  // =========================================================================
  // TENANT-ISOLATED PERSISTENT WORKSPACE API
  // =========================================================================

  app.get(
    "/api/workspace/organisations",
    auth.requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const session = req.auth!;
      const organisations = session.is_env_admin
        ? store.listOrganisations()
        : store.listOrganisations(session.user.org_id);
      res.json({ organisations });
    }
  );

  app.post(
    "/api/workspace/organisations",
    auth.requireAuth,
    auth.requirePermission("manage_org"),
    (req: AuthenticatedRequest, res: Response) => {
      const session = req.auth!;
      if (!session.is_env_admin) {
        res.status(403).json({
          error: "Only the platform administrator may provision new tenant organisations.",
        });
        return;
      }
      const body = sanitizePlainObject(req.body);
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name) {
        res.status(400).json({ error: "Organisation name is required." });
        return;
      }
      const org = store.createOrganisation({
        name,
        jurisdiction: typeof body.jurisdiction === "string" ? body.jurisdiction : "EU",
        sector: typeof body.sector === "string" ? body.sector : "General",
      });
      res.status(201).json({ organisation: org });
    }
  );

  app.delete(
    "/api/workspace/organisations/:id",
    auth.requireAuth,
    auth.requirePermission("manage_org"),
    (req: AuthenticatedRequest, res: Response) => {
      const session = req.auth!;
      if (!session.is_env_admin) {
        res.status(403).json({
          error: "Only the platform administrator may delete tenant organisations.",
        });
        return;
      }
      const removed = store.deleteOrganisation(req.params.id);
      if (!removed) {
        res.status(404).json({ error: "Organisation not found." });
        return;
      }
      res.json({ ok: true });
    }
  );

  app.get(
    "/api/workspace/deployments",
    auth.requireAuth,
    auth.requirePermission("view_registry"),
    (req: AuthenticatedRequest, res: Response) => {
      const orgScope = auth.resolveOrgScope(
        req.auth!,
        typeof req.query.org_id === "string" ? req.query.org_id : undefined
      );
      if (!orgScope) {
        res.status(403).json({ error: "Access denied for the requested organisation." });
        return;
      }
      res.json({ deployments: store.listDeployments(orgScope) });
    }
  );

  app.post(
    "/api/workspace/deployments",
    auth.requireAuth,
    auth.requirePermission("classify"),
    (req: AuthenticatedRequest, res: Response) => {
      const session = req.auth!;
      const rawBody =
        req.body && typeof req.body === "object" && !Array.isArray(req.body)
          ? (req.body as { context?: unknown; org_id?: unknown })
          : {};
      const rawCtx = sanitizePlainObject(rawBody.context ?? req.body);
      const requestedOrgId =
        typeof rawBody.org_id === "string" ? rawBody.org_id : undefined;
      const orgScope = auth.resolveOrgScope(session, requestedOrgId);
      if (!orgScope) {
        res.status(403).json({ error: "Cannot save deployment into another organisation." });
        return;
      }
      const targetOrg = store.getOrganisationById(orgScope);
      const result = engine.classify({
        ...rawCtx,
        organisation_name:
          typeof rawCtx.organisation_name === "string" && rawCtx.organisation_name.trim()
            ? rawCtx.organisation_name
            : targetOrg?.name ?? session.user.organisation_name,
      });
      const markdown = formatDecisionLogMarkdown(result);
      const saved = store.saveDeployment({
        org_id: orgScope,
        organisation_name: targetOrg?.name ?? session.user.organisation_name,
        system_name: result.system_name || "Untitled deployment",
        created_by: session.user.email,
        context: rawCtx,
        result: result as unknown as Record<string, unknown>,
        markdown,
      });
      auditLedger.append({
        action: "workspace.deployment_saved",
        actor: session.user.email,
        organisation: saved.organisation_name,
        entity_type: "classification",
        entity_id: saved.id,
        summary: `Saved "${saved.system_name}" v${saved.version_number} to persistent tenant store.`,
        engine_version: VERSION,
        rule_version: RULE_VERSION,
      });
      res.status(201).json({ deployment: saved });
    }
  );

  app.delete(
    "/api/workspace/deployments/:id",
    auth.requireAuth,
    auth.requirePermission("manage_org"),
    (req: AuthenticatedRequest, res: Response) => {
      const orgScope = auth.resolveOrgScope(
        req.auth!,
        typeof req.query.org_id === "string" ? req.query.org_id : undefined
      );
      if (!orgScope) {
        res.status(403).json({ error: "Access denied for the requested organisation." });
        return;
      }
      const deleted = store.deleteDeployment(req.params.id, orgScope);
      if (!deleted) {
        res.status(404).json({ error: "Deployment not found in your organisation." });
        return;
      }
      res.json({ ok: true });
    }
  );

  app.get(
    "/api/workspace/tasks",
    auth.requireAuth,
    auth.requirePermission("view_registry"),
    (req: AuthenticatedRequest, res: Response) => {
      const orgScope = auth.resolveOrgScope(
        req.auth!,
        typeof req.query.org_id === "string" ? req.query.org_id : undefined
      );
      if (!orgScope) {
        res.status(403).json({ error: "Access denied for the requested organisation." });
        return;
      }
      res.json({ tasks: store.listTasks(orgScope) });
    }
  );

  app.post(
    "/api/workspace/tasks",
    auth.requireAuth,
    auth.requirePermission("edit_tasks"),
    (req: AuthenticatedRequest, res: Response) => {
      const session = req.auth!;
      const body = sanitizePlainObject(req.body);
      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (!title) {
        res.status(400).json({ error: "Task title is required." });
        return;
      }
      const priority =
        body.priority === "critical" ||
        body.priority === "high" ||
        body.priority === "medium" ||
        body.priority === "low"
          ? body.priority
          : "medium";
      const task = store.createTask({
        org_id: session.user.org_id,
        deployment_id: typeof body.deployment_id === "string" ? body.deployment_id.slice(0, 80) : "",
        deployment_name: typeof body.deployment_name === "string" ? body.deployment_name.slice(0, 120) : "General",
        title: title.slice(0, 160),
        article: typeof body.article === "string" ? body.article.slice(0, 80) : "",
        priority,
        status: "todo",
        assignee: typeof body.assignee === "string" ? body.assignee.slice(0, 100) : "",
        due_date: typeof body.due_date === "string" ? body.due_date.slice(0, 40) : "",
        description: typeof body.description === "string" ? body.description.slice(0, 1000) : "",
        reviewer_comment: "",
      });
      res.status(201).json({ task });
    }
  );

  app.patch(
    "/api/workspace/tasks/:id",
    auth.requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const session = req.auth!;
      if (
        !hasPermission(session.user.role, "edit_tasks") &&
        !hasPermission(session.user.role, "update_assigned_tasks")
      ) {
        res.status(403).json({ error: "Insufficient role permissions to update tasks." });
        return;
      }
      const body = sanitizePlainObject(req.body);
      const status =
        body.status === "todo" ||
        body.status === "in_progress" ||
        body.status === "review" ||
        body.status === "done"
          ? body.status
          : undefined;
      const priority =
        body.priority === "critical" ||
        body.priority === "high" ||
        body.priority === "medium" ||
        body.priority === "low"
          ? body.priority
          : undefined;
      const updated = store.updateTask(req.params.id, session.user.org_id, {
        status,
        priority,
        assignee: typeof body.assignee === "string" ? body.assignee : undefined,
        due_date: typeof body.due_date === "string" ? body.due_date : undefined,
        reviewer_comment:
          typeof body.reviewer_comment === "string" ? body.reviewer_comment : undefined,
        title: typeof body.title === "string" ? body.title : undefined,
      });
      if (!updated) {
        res.status(404).json({ error: "Task not found in your organisation." });
        return;
      }
      res.json({ task: updated });
    }
  );

  app.delete(
    "/api/workspace/tasks/:id",
    auth.requireAuth,
    auth.requirePermission("edit_tasks"),
    (req: AuthenticatedRequest, res: Response) => {
      const deleted = store.deleteTask(req.params.id, req.auth!.user.org_id);
      if (!deleted) {
        res.status(404).json({ error: "Task not found in your organisation." });
        return;
      }
      res.json({ ok: true });
    }
  );

  app.get(
    "/api/workspace/evidence",
    auth.requireAuth,
    auth.requirePermission("view_registry"),
    (req: AuthenticatedRequest, res: Response) => {
      const orgScope = auth.resolveOrgScope(
        req.auth!,
        typeof req.query.org_id === "string" ? req.query.org_id : undefined
      );
      if (!orgScope) {
        res.status(403).json({ error: "Access denied for the requested organisation." });
        return;
      }
      res.json({ evidence: store.listEvidence(orgScope) });
    }
  );

  app.patch(
    "/api/workspace/evidence/:id",
    auth.requireAuth,
    auth.requirePermission("verify_evidence"),
    (req: AuthenticatedRequest, res: Response) => {
      const body = sanitizePlainObject(req.body);
      const status =
        body.status === "pending" ||
        body.status === "verified" ||
        body.status === "rejected"
          ? body.status
          : null;
      if (!status) {
        res.status(400).json({ error: "Status must be pending, verified, or rejected." });
        return;
      }
      const updated = store.updateEvidenceStatus(
        req.params.id,
        req.auth!.user.org_id,
        status
      );
      if (!updated) {
        res.status(404).json({ error: "Evidence record not found in your organisation." });
        return;
      }
      res.json({ evidence: updated });
    }
  );

  // =========================================================================
  // ENCRYPTED EVIDENCE VAULT (AES-256-GCM AT REST, ORG-ISOLATED)
  // =========================================================================

  app.post(
    "/api/vault/upload",
    auth.requireAuth,
    auth.requirePermission("upload_evidence"),
    (req: AuthenticatedRequest, res: Response) => {
      const session = req.auth!;
      const body =
        req.body && typeof req.body === "object" && !Array.isArray(req.body)
          ? (req.body as Record<string, unknown>)
          : {};
      const title = typeof body.title === "string" ? body.title.trim().slice(0, 160) : "";
      const filenameRaw =
        typeof body.filename === "string" ? body.filename.trim() : "evidence.bin";
      const safeFilename = path
        .basename(filenameRaw)
        .replace(/[^\w.\- ()]/g, "_")
        .slice(0, 180) || "evidence.bin";
      const mimeType =
        typeof body.mime_type === "string" ? body.mime_type.trim() : "application/octet-stream";
      const contentBase64 =
        typeof body.content_base64 === "string" ? body.content_base64 : "";
      const externalUrl =
        typeof body.external_url === "string" ? body.external_url.trim() : "";

      if (!title) {
        res.status(400).json({ error: "Evidence title is required." });
        return;
      }
      if (!contentBase64) {
        res.status(400).json({ error: "File content_base64 is required for encrypted vault upload." });
        return;
      }
      if (!ALLOWED_EVIDENCE_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          error: "Unsupported file type. Allowed: PDF, DOCX, XLSX, TXT, MD, CSV, JSON, PNG, JPEG.",
        });
        return;
      }
      if (externalUrl && !isSafeHttpUrl(externalUrl)) {
        res.status(400).json({ error: "External URL must use http:// or https://." });
        return;
      }

      const plaintext = Buffer.from(contentBase64, "base64");
      if (plaintext.length === 0 || plaintext.length > MAX_EVIDENCE_BYTES) {
        res.status(400).json({
          error: `File must be between 1 byte and ${MAX_EVIDENCE_BYTES / (1024 * 1024)} MB.`,
        });
        return;
      }

      const storedBlob = vault.storeEncrypted(plaintext);
      const linkedRules = Array.isArray(body.linked_rules)
        ? body.linked_rules
            .filter((r): r is string => typeof r === "string")
            .slice(0, 20)
            .map((r) => r.slice(0, 32))
        : [];

      const record = store.createEvidence({
        org_id: session.user.org_id,
        organisation_name: session.user.organisation_name,
        deployment_name:
          typeof body.deployment_name === "string"
            ? body.deployment_name.slice(0, 120)
            : "General Governance",
        title,
        category:
          typeof body.category === "string" ? body.category.slice(0, 40) : "technical_doc",
        filename: safeFilename,
        mime_type: mimeType,
        size_bytes: plaintext.length,
        sha256: storedBlob.sha256,
        external_url: externalUrl,
        linked_rules: linkedRules,
        status: "pending",
        vault_id: storedBlob.vault_id,
        uploaded_by: session.user.email,
        notes: typeof body.notes === "string" ? body.notes.slice(0, 1000) : "",
      });

      auditLedger.append({
        action: "vault.evidence_encrypted",
        actor: session.user.email,
        organisation: session.user.organisation_name,
        entity_type: "evidence",
        entity_id: record.id,
        summary: `Encrypted "${title}" (${safeFilename}, ${plaintext.length} bytes) in vault using AES-256-GCM.`,
        engine_version: VERSION,
        rule_version: RULE_VERSION,
      });

      res.status(201).json({
        evidence: record,
        vault_key_mode: vault.getKeyMode(),
      });
    }
  );

  app.get(
    "/api/vault/:id/download",
    auth.requireAuth,
    auth.requirePermission("view_registry"),
    (req: AuthenticatedRequest, res: Response) => {
      const session = req.auth!;
      const identifier = req.params.id;
      const record =
        store.getEvidenceByVaultId(identifier) ?? store.getEvidenceById(identifier);
      if (!record || !record.vault_id) {
        res.status(404).json({ error: "Vault evidence file not found." });
        return;
      }
      if (record.org_id !== session.user.org_id && !session.is_env_admin) {
        res.status(403).json({
          error: "Access denied: evidence belongs to another organisation.",
        });
        return;
      }
      try {
        const decrypted = vault.readDecrypted(record.vault_id);
        const digest = crypto.createHash("sha256").update(decrypted).digest("hex");
        if (digest !== record.sha256) {
          res.status(500).json({ error: "Evidence integrity verification failed." });
          return;
        }
        const safeDownloadName =
          path.basename(record.filename || "evidence.bin").replace(/[^\w.\- ()]/g, "_") ||
          "evidence.bin";
        res
          .type(record.mime_type || "application/octet-stream")
          .setHeader(
            "Content-Disposition",
            `attachment; filename="${safeDownloadName}"`
          )
          .setHeader("X-Evidence-SHA256", digest)
          .send(decrypted);
      } catch {
        res.status(404).json({
          error:
            "Encrypted file could not be decrypted. Ensure the configured vault key matches the key used at upload.",
        });
      }
    }
  );

  app.delete(
    "/api/vault/:id",
    auth.requireAuth,
    auth.requirePermission("verify_evidence"),
    (req: AuthenticatedRequest, res: Response) => {
      const session = req.auth!;
      const identifier = req.params.id;
      const record =
        store.getEvidenceByVaultId(identifier) ?? store.getEvidenceById(identifier);
      if (!record) {
        res.status(404).json({ error: "Evidence record not found." });
        return;
      }
      if (record.org_id !== session.user.org_id && !session.is_env_admin) {
        res.status(403).json({
          error: "Access denied: evidence belongs to another organisation.",
        });
        return;
      }
      const removed = store.deleteEvidence(record.id, record.org_id);
      if (removed?.vault_id) {
        vault.deleteBlob(removed.vault_id);
      }
      res.json({ ok: true });
    }
  );

  return { app, engine, auditLedger, store, auth, vault };
}

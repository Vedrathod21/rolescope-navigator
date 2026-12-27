/**
 * ROLESCOPE NAVIGATOR — Automated HTTP API, Security & Report Generation Tests
 * Spins up createApiApp() on an ephemeral localhost port (0) and shuts down cleanly.
 */

import assert from "node:assert/strict";
import http from "node:http";
import { createApiApp } from "../src/server/createApp.js";

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  FAIL  ${name}`);
    console.error("       ", err instanceof Error ? err.message : err);
  }
}

async function run() {
  const { app } = createApiApp({ rateLimitPerMinute: 200 });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Could not bind ephemeral test port.");
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    console.log("\nROLESCOPE NAVIGATOR — API & Security Integration Tests\n");

    await test("GET /api/health returns v2.0.0 and security headers", async () => {
      const res = await fetch(`${baseUrl}/api/health`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("x-content-type-options"), "nosniff");
      assert.equal(res.headers.get("referrer-policy"), "no-referrer");
      assert.equal(res.headers.get("x-powered-by"), null);
      const data = (await res.json()) as { version: string; status: string };
      assert.equal(data.status, "ok");
      assert.equal(data.version, "2.0.0");
    });

    await test("GET /api/legal/articles returns enacted EUR-Lex catalog", async () => {
      const res = await fetch(`${baseUrl}/api/legal/articles`);
      assert.equal(res.status, 200);
      const data = (await res.json()) as {
        regulation: string;
        provisions: Array<{ source_url: string }>;
      };
      assert.equal(data.regulation, "Regulation (EU) 2024/1689");
      assert.ok(data.provisions.length >= 10);
      assert.ok(
        data.provisions.every((p) => p.source_url.startsWith("https://eur-lex.europa.eu/"))
      );
    });

    await test("POST /api/classify classifies Art. 25 rebrand and records audit entry", async () => {
      const res = await fetch(`${baseUrl}/api/classify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_name: "CreditSense EU",
          organisation_name: "AlphaBank",
          uses_under_own_authority: true,
          used_for_credit_scoring_or_creditworthiness: true,
          puts_own_name_or_trademark_on_system: true,
          system_remains_or_becomes_high_risk_after_change: true,
        }),
      });
      assert.equal(res.status, 200);
      const data = (await res.json()) as {
        result: {
          role: { primary_role: string; role_upgrade_triggered: boolean };
          risk: { risk_tier: string };
        };
        markdown: string;
      };
      assert.equal(data.result.role.primary_role, "provider");
      assert.equal(data.result.role.role_upgrade_triggered, true);
      assert.equal(data.result.risk.risk_tier, "high_risk");
      assert.ok(data.markdown.includes("CreditSense EU"));
    });

    await test("POST /api/classify strips prototype-pollution keys safely", async () => {
      const res = await fetch(`${baseUrl}/api/classify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: '{"system_name":"SafeSys","__proto__":{"polluted":true},"constructor":{"bad":1}}',
      });
      assert.equal(res.status, 200);
      assert.equal(({} as Record<string, unknown>).polluted, undefined);
    });

    await test("Malformed JSON payload returns HTTP 400", async () => {
      const res = await fetch(`${baseUrl}/api/classify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad json",
      });
      assert.equal(res.status, 400);
    });

    await test("POST /api/compare returns rule diff between two deployments", async () => {
      const res = await fetch(`${baseUrl}/api/compare`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deploymentA: {
            system_name: "SupportBot",
            uses_under_own_authority: true,
            interacts_directly_with_natural_persons: true,
          },
          deploymentB: {
            system_name: "CreditBot",
            uses_under_own_authority: true,
            used_for_credit_scoring_or_creditworthiness: true,
            puts_own_name_or_trademark_on_system: true,
            system_remains_or_becomes_high_risk_after_change: true,
          },
        }),
      });
      assert.equal(res.status, 200);
      const data = (await res.json()) as {
        role_changed: boolean;
        risk_changed: boolean;
      };
      assert.equal(data.role_changed, true);
      assert.equal(data.risk_changed, true);
    });

    await test("POST /api/evidence/validate rejects unsupported MIME, oversized files, and javascript: URLs", async () => {
      const badMime = await fetch(`${baseUrl}/api/evidence/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Bad File",
          mime_type: "application/x-msdownload",
        }),
      });
      assert.equal(badMime.status, 400);

      const bigFile = await fetch(`${baseUrl}/api/evidence/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Too Large",
          mime_type: "application/pdf",
          size_bytes: 25 * 1024 * 1024,
        }),
      });
      assert.equal(bigFile.status, 400);

      const badUrl = await fetch(`${baseUrl}/api/evidence/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Bad URL",
          external_url: "javascript:alert(1)",
        }),
      });
      assert.equal(badUrl.status, 400);

      const valid = await fetch(`${baseUrl}/api/evidence/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Model Card v1",
          filename: "model-card.pdf",
          mime_type: "application/pdf",
          size_bytes: 1200,
          content_base64: Buffer.from("hello evidence").toString("base64"),
          organisation: "AlphaBank",
        }),
      });
      assert.equal(valid.status, 200);
      const validBody = (await valid.json()) as { valid: boolean; sha256: string };
      assert.equal(validBody.valid, true);
      assert.equal(validBody.sha256.length, 64);
    });

    await test("POST /api/reports/csv mitigates spreadsheet formula injection", async () => {
      const res = await fetch(`${baseUrl}/api/reports/csv`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          results: [{ system_name: "=SUM(A1:A5)", organisation_name: "+Cmd" }],
        }),
      });
      assert.equal(res.status, 200);
      const csv = await res.text();
      assert.ok(csv.includes("'=SUM(A1:A5)"));
      assert.ok(csv.includes("'+Cmd"));
    });

    await test("POST /api/reports/docx generates valid OOXML (.docx ZIP magic bytes)", async () => {
      const res = await fetch(`${baseUrl}/api/reports/docx`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context: {
            system_name: "HR Screener",
            organisation_name: "BetaCorp",
            used_for_recruitment_or_selection: true,
          },
          evidence: [{ title: "Bias Audit", status: "verified", sha256: "abcdef123456" }],
        }),
      });
      assert.equal(res.status, 200);
      assert.match(res.headers.get("content-type") ?? "", /wordprocessingml\.document/);
      const buf = Buffer.from(await res.arrayBuffer());
      assert.ok(buf.length > 2000);
      // PK\x03\x04 ZIP header for DOCX
      assert.equal(buf[0], 0x50);
      assert.equal(buf[1], 0x4b);
    });

    await test("POST /api/reports/pdf generates valid PDF (%PDF magic header)", async () => {
      const res = await fetch(`${baseUrl}/api/reports/pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context: {
            system_name: "HR Screener",
            organisation_name: "BetaCorp",
            used_for_recruitment_or_selection: true,
          },
        }),
      });
      assert.equal(res.status, 200);
      assert.match(res.headers.get("content-type") ?? "", /application\/pdf/);
      const buf = Buffer.from(await res.arrayBuffer());
      assert.ok(buf.length > 1000);
      assert.equal(buf.subarray(0, 4).toString("ascii"), "%PDF");
    });

    await test("POST /api/reports/master/docx and /pdf return valid binary documents", async () => {
      const docxRes = await fetch(`${baseUrl}/api/reports/master/docx`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organisation_scope: "AlphaBank",
          contexts: [{ system_name: "Bot A", organisation_name: "AlphaBank" }],
          evidence_count: 1,
          open_tasks_count: 2,
        }),
      });
      assert.equal(docxRes.status, 200);
      const docxBuf = Buffer.from(await docxRes.arrayBuffer());
      assert.equal(docxBuf[0], 0x50);
      assert.equal(docxBuf[1], 0x4b);

      const pdfRes = await fetch(`${baseUrl}/api/reports/master/pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organisation_scope: "AlphaBank",
          contexts: [{ system_name: "Bot A", organisation_name: "AlphaBank" }],
          evidence_count: 1,
          open_tasks_count: 2,
        }),
      });
      assert.equal(pdfRes.status, 200);
      const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
      assert.equal(pdfBuf.subarray(0, 4).toString("ascii"), "%PDF");
    });

    await test("GET /api/audit scopes by organisation and verifies hash chain", async () => {
      const res = await fetch(`${baseUrl}/api/audit?organisation=AlphaBank`);
      assert.equal(res.status, 200);
      const data = (await res.json()) as {
        records: Array<{ organisation: string; entity_type: string }>;
        verification: { valid: boolean };
      };
      assert.equal(data.verification.valid, true);
      assert.ok(data.records.length >= 1);
      assert.ok(
        data.records.every(
          (r) =>
            r.organisation.toLowerCase() === "alphabank" ||
            r.entity_type === "system"
        )
      );
    });

    await test("GET /api/deliverables/:filename serves verified DOCX/PDF and blocks traversal", async () => {
      const docx = await fetch(
        `${baseUrl}/api/deliverables/rolescope-navigator-infinity-dynasty-report.docx`
      );
      assert.equal(docx.status, 200);
      const docxBuf = Buffer.from(await docx.arrayBuffer());
      assert.equal(docxBuf[0], 0x50);
      assert.equal(docxBuf[1], 0x4b);

      const pdf = await fetch(
        `${baseUrl}/api/deliverables/rolescope-navigator-infinity-dynasty-report.pdf`
      );
      assert.equal(pdf.status, 200);
      const pdfBuf = Buffer.from(await pdf.arrayBuffer());
      assert.equal(pdfBuf.subarray(0, 4).toString("ascii"), "%PDF");

      const traversal = await fetch(
        `${baseUrl}/api/deliverables/..%2F..%2Fpackage.json`
      );
      assert.equal(traversal.status, 404);
    });

    await test("AuditLedger append-only JSONL persistence survives reload with intact chain", async () => {
      const fs = await import("node:fs");
      const os = await import("node:os");
      const path = await import("node:path");
      const { AuditLedger } = await import("../src/rolescope/audit.js");
      const tmpPath = path.join(os.tmpdir(), `rolescope-audit-${Date.now()}.jsonl`);
      try {
        const ledgerA = new AuditLedger({ persistPath: tmpPath });
        ledgerA.append({
          action: "test.first",
          organisation: "GammaOrg",
          entity_type: "system",
          entity_id: "id-1",
          summary: "First event",
          engine_version: "2.0.0",
          rule_version: "2026.02-eu-ai-act-1.0",
        });
        ledgerA.append({
          action: "test.second",
          organisation: "GammaOrg",
          entity_type: "classification",
          entity_id: "id-2",
          summary: "Second event",
          engine_version: "2.0.0",
          rule_version: "2026.02-eu-ai-act-1.0",
        });

        const ledgerB = new AuditLedger({ persistPath: tmpPath });
        assert.equal(ledgerB.getAll(10).length, 2);
        assert.equal(ledgerB.verifyChain().valid, true);
      } finally {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      }
    });

    await test("GET /api/openapi.json returns OpenAPI 3.0.3 spec and X-Request-Id header", async () => {
      const res = await fetch(`${baseUrl}/api/openapi.json`);
      assert.equal(res.status, 200);
      assert.ok(Boolean(res.headers.get("x-request-id")));
      const spec = (await res.json()) as {
        openapi: string;
        paths: Record<string, unknown>;
      };
      assert.equal(spec.openapi, "3.0.3");
      assert.ok("/api/classify" in spec.paths);
      assert.ok("/api/reports/risk" in spec.paths);
    });

    await test("POST /api/reports/risk aggregates risk tiers, roles, and Annex III exposure", async () => {
      const res = await fetch(`${baseUrl}/api/reports/risk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contexts: [
            {
              system_name: "HR Tool",
              used_for_recruitment_or_selection: true,
              developed_by_org: true,
              places_on_market_under_own_name: true,
            },
            {
              system_name: "Chat Helper",
              interacts_directly_with_natural_persons: true,
              uses_under_own_authority: true,
            },
          ],
        }),
      });
      assert.equal(res.status, 200);
      const data = (await res.json()) as {
        total_deployments: number;
        by_risk_tier: Record<string, number>;
        annex_iii_exposure: Record<string, number>;
      };
      assert.equal(data.total_deployments, 2);
      assert.equal(data.by_risk_tier.high_risk, 1);
      assert.equal(data.by_risk_tier.limited_risk, 1);
      assert.equal(data.annex_iii_exposure["4_employment_workers_management"], 1);
    });

    await test("Protected workspace and vault routes require Bearer auth (HTTP 401)", async () => {
      const depRes = await fetch(`${baseUrl}/api/workspace/deployments`);
      assert.equal(depRes.status, 401);
      const vaultRes = await fetch(`${baseUrl}/api/vault/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Secret Doc" }),
      });
      assert.equal(vaultRes.status, 401);
    });
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }

  // Dedicated isolated persistence, auth, RBAC, multi-tenant isolation & AES-256-GCM vault suite
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const crypto = await import("node:crypto");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rolescope-enterprise-"));
  const storePath = path.join(tmpDir, "workspace-store.json");
  const vaultDir = path.join(tmpDir, "vault");
  const auditPath = path.join(tmpDir, "audit.jsonl");

  const prevVaultKey = process.env.EVIDENCE_VAULT_KEY;
  const prevAdminPasscode = process.env.ADMIN_PASSCODE;
  process.env.EVIDENCE_VAULT_KEY = crypto.randomBytes(32).toString("hex");
  delete process.env.ADMIN_PASSCODE;

  let srv1 = http.createServer(
    createApiApp({
      rateLimitPerMinute: 200,
      workspaceStorePath: storePath,
      vaultDir,
      auditLogPath: auditPath,
    }).app
  );
  await new Promise<void>((resolve) => srv1.listen(0, "127.0.0.1", resolve));
  const addr1 = srv1.address();
  if (!addr1 || typeof addr1 === "string") throw new Error("Bind failed");
  const url1 = `http://127.0.0.1:${addr1.port}`;

  let orgAToken = "";
  let orgAId = "";
  let uploadedVaultId = "";
  let uploadedSha = "";
  const secretPlaintext = "CONFIDENTIAL-MODEL-CARD-PAYLOAD-987654321";

  try {
    await test("First-run admin bootstrap claims Org A and locks out repeat claims (HTTP 409)", async () => {
      const statusBefore = (await (await fetch(`${url1}/api/auth/status`)).json()) as {
        configured: boolean;
        vault_key_mode: string;
        store_mode: string;
      };
      assert.equal(statusBefore.configured, false);
      assert.equal(statusBefore.vault_key_mode, "env");
      assert.equal(statusBefore.store_mode, "atomic_json_file");

      const claim = await fetch(`${url1}/api/auth/bootstrap`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_name: "Alpha Holdings EU",
          name: "Alice Admin",
          email: "alice@alpha.eu",
          password: "StrongPassword!123",
        }),
      });
      assert.equal(claim.status, 201);
      const claimData = (await claim.json()) as {
        token: string;
        user: { org_id: string; role: string; password_hash?: string };
      };
      assert.ok(claimData.token.length >= 32);
      assert.equal(claimData.user.role, "org_admin");
      assert.equal(claimData.user.password_hash, undefined);
      orgAToken = claimData.token;
      orgAId = claimData.user.org_id;

      // Second bootstrap attempt MUST fail with 409
      const repeat = await fetch(`${url1}/api/auth/bootstrap`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_name: "Rogue Org",
          name: "Eve",
          email: "eve@rogue.eu",
          password: "StrongPassword!123",
        }),
      });
      assert.equal(repeat.status, 409);
    });

    await test("scrypt login succeeds with valid password and rejects invalid password (HTTP 401)", async () => {
      const bad = await fetch(`${url1}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "alice@alpha.eu", password: "WrongPassword" }),
      });
      assert.equal(bad.status, 401);

      const ok = await fetch(`${url1}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "alice@alpha.eu", password: "StrongPassword!123" }),
      });
      assert.equal(ok.status, 200);
      const data = (await ok.json()) as { token: string };
      assert.ok(data.token.length >= 32);
    });

    await test("RBAC denies ai_engineer from user provisioning and auditor_readonly from writes (HTTP 403)", async () => {
      const createEng = await fetch(`${url1}/api/auth/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${orgAToken}`,
        },
        body: JSON.stringify({
          name: "Bob Engineer",
          email: "bob@alpha.eu",
          password: "EngineerPass!123",
          role: "ai_engineer",
        }),
      });
      assert.equal(createEng.status, 201);

      const createAud = await fetch(`${url1}/api/auth/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${orgAToken}`,
        },
        body: JSON.stringify({
          name: "Carol Auditor",
          email: "carol@alpha.eu",
          password: "AuditorPass!123",
          role: "auditor_readonly",
        }),
      });
      assert.equal(createAud.status, 201);

      const engLogin = (await (
        await fetch(`${url1}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "bob@alpha.eu", password: "EngineerPass!123" }),
        })
      ).json()) as { token: string };

      const engDenied = await fetch(`${url1}/api/auth/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${engLogin.token}`,
        },
        body: JSON.stringify({
          name: "Unauthorized",
          email: "no@alpha.eu",
          password: "Password!123",
          role: "org_admin",
        }),
      });
      assert.equal(engDenied.status, 403);

      const audLogin = (await (
        await fetch(`${url1}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "carol@alpha.eu", password: "AuditorPass!123" }),
        })
      ).json()) as { token: string };

      const audWriteDenied = await fetch(`${url1}/api/workspace/deployments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${audLogin.token}`,
        },
        body: JSON.stringify({ system_name: "Forbidden Write" }),
      });
      assert.equal(audWriteDenied.status, 403);
    });

    await test("Encrypted vault stores ciphertext on disk and decrypts matching SHA-256 on download", async () => {
      const saveDep = await fetch(`${url1}/api/workspace/deployments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${orgAToken}`,
        },
        body: JSON.stringify({
          context: {
            system_name: "Alpha Credit Engine",
            used_for_credit_scoring_or_creditworthiness: true,
            uses_under_own_authority: true,
          },
        }),
      });
      assert.equal(saveDep.status, 201);

      const upload = await fetch(`${url1}/api/vault/upload`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${orgAToken}`,
        },
        body: JSON.stringify({
          title: "Confidential Model Card",
          filename: "model-card.txt",
          mime_type: "text/plain",
          content_base64: Buffer.from(secretPlaintext, "utf8").toString("base64"),
          linked_rules: ["K-03"],
        }),
      });
      assert.equal(upload.status, 201);
      const uploaded = (await upload.json()) as {
        evidence: { vault_id: string; sha256: string };
      };
      uploadedVaultId = uploaded.evidence.vault_id;
      uploadedSha = uploaded.evidence.sha256;

      // Verify on-disk blob is encrypted (must NOT contain plaintext)
      const encPath = path.join(vaultDir, `${uploadedVaultId}.enc`);
      assert.ok(fs.existsSync(encPath));
      const diskBytes = fs.readFileSync(encPath);
      assert.equal(diskBytes.includes(Buffer.from(secretPlaintext, "utf8")), false);

      // Authenticated download returns exact decrypted plaintext + matching SHA-256 header
      const dl = await fetch(`${url1}/api/vault/${uploadedVaultId}/download`, {
        headers: { Authorization: `Bearer ${orgAToken}` },
      });
      assert.equal(dl.status, 200);
      assert.equal(dl.headers.get("x-evidence-sha256"), uploadedSha);
      assert.equal(await dl.text(), secretPlaintext);
    });
  } finally {
    await new Promise<void>((resolve, reject) =>
      srv1.close((err) => (err ? reject(err) : resolve()))
    );
  }

  // Restart server instance using the SAME store/vault + ADMIN_PASSCODE to verify persistence AND cross-org isolation
  process.env.ADMIN_PASSCODE = "EnvOverridePass!999";
  srv1 = http.createServer(
    createApiApp({
      rateLimitPerMinute: 200,
      workspaceStorePath: storePath,
      vaultDir,
      auditLogPath: auditPath,
    }).app
  );
  await new Promise<void>((resolve) => srv1.listen(0, "127.0.0.1", resolve));
  const addr2 = srv1.address();
  if (!addr2 || typeof addr2 === "string") throw new Error("Bind failed");
  const url2 = `http://127.0.0.1:${addr2.port}`;

  try {
    await test("Persistence survives restart & cross-organisation tenant isolation blocks Org B from Org A data/vault", async () => {
      // Alice logs back in after restart and still sees persisted deployment & encrypted file
      const aliceLogin = (await (
        await fetch(`${url2}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "alice@alpha.eu", password: "StrongPassword!123" }),
        })
      ).json()) as { token: string };

      const depsAfter = (await (
        await fetch(`${url2}/api/workspace/deployments`, {
          headers: { Authorization: `Bearer ${aliceLogin.token}` },
        })
      ).json()) as { deployments: Array<{ system_name: string }> };
      assert.equal(depsAfter.deployments.length, 1);
      assert.equal(depsAfter.deployments[0].system_name, "Alpha Credit Engine");

      // Platform admin (via ADMIN_PASSCODE) creates Org B & Org B admin
      const envLogin = (await (
        await fetch(`${url2}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ passcode: "EnvOverridePass!999" }),
        })
      ).json()) as { token: string };

      const orgBRes = await fetch(`${url2}/api/workspace/organisations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${envLogin.token}`,
        },
        body: JSON.stringify({ name: "Beta Logistics GmbH" }),
      });
      assert.equal(orgBRes.status, 201);
      const orgB = ((await orgBRes.json()) as { organisation: { id: string } }).organisation;

      const userBRes = await fetch(`${url2}/api/auth/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${envLogin.token}`,
        },
        body: JSON.stringify({
          org_id: orgB.id,
          name: "Dirk Beta",
          email: "dirk@beta.de",
          password: "BetaPassword!123",
          role: "org_admin",
        }),
      });
      assert.equal(userBRes.status, 201);

      const betaLogin = (await (
        await fetch(`${url2}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "dirk@beta.de", password: "BetaPassword!123" }),
        })
      ).json()) as { token: string };

      // Org B CANNOT list Org A's deployments by passing ?org_id=...
      const crossQuery = await fetch(
        `${url2}/api/workspace/deployments?org_id=${encodeURIComponent(orgAId)}`,
        { headers: { Authorization: `Bearer ${betaLogin.token}` } }
      );
      assert.equal(crossQuery.status, 403);

      // Org B CANNOT download Org A's encrypted vault file
      const crossDownload = await fetch(`${url2}/api/vault/${uploadedVaultId}/download`, {
        headers: { Authorization: `Bearer ${betaLogin.token}` },
      });
      assert.equal(crossDownload.status, 403);

      // Org B CANNOT delete Org A's encrypted vault file
      const crossDelete = await fetch(`${url2}/api/vault/${uploadedVaultId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${betaLogin.token}` },
      });
      assert.equal(crossDelete.status, 403);

      // Org A can still decrypt its file after server restart because EVIDENCE_VAULT_KEY matched
      const aliceDl = await fetch(`${url2}/api/vault/${uploadedVaultId}/download`, {
        headers: { Authorization: `Bearer ${aliceLogin.token}` },
      });
      assert.equal(aliceDl.status, 200);
      assert.equal(await aliceDl.text(), secretPlaintext);
    });
  } finally {
    await new Promise<void>((resolve, reject) =>
      srv1.close((err) => (err ? reject(err) : resolve()))
    );
    if (prevVaultKey === undefined) delete process.env.EVIDENCE_VAULT_KEY;
    else process.env.EVIDENCE_VAULT_KEY = prevVaultKey;
    if (prevAdminPasscode === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = prevAdminPasscode;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Verify Vercel serverless entrypoint (api/index.ts) end-to-end under VERCEL=1
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  const { default: vercelApp } = await import("../api/index.js");
  const vercelSrv = http.createServer(vercelApp);
  await new Promise<void>((resolve) => vercelSrv.listen(0, "127.0.0.1", resolve));
  const vAddr = vercelSrv.address();
  if (!vAddr || typeof vAddr === "string") throw new Error("Bind failed");
  const vUrl = `http://127.0.0.1:${vAddr.port}`;

  try {
    await test("Vercel serverless entrypoint (api/index.ts) handles full API & deliverable flow under /tmp", async () => {
      const h = await fetch(`${vUrl}/api/health`);
      assert.equal(h.status, 200);
      const hData = (await h.json()) as {
        status: string;
        runtime_environment: string;
      };
      assert.equal(hData.status, "ok");

      const cls = await fetch(`${vUrl}/api/classify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_name: "Vercel Smoke Test Bot",
          uses_under_own_authority: true,
          interacts_directly_with_natural_persons: true,
        }),
      });
      assert.equal(cls.status, 200);
      const clsData = (await cls.json()) as { result: { risk: { risk_tier: string } } };
      assert.equal(clsData.result.risk.risk_tier, "limited_risk");

      const pdf = await fetch(
        `${vUrl}/api/deliverables/rolescope-navigator-infinity-dynasty-report.pdf`
      );
      assert.equal(pdf.status, 200);
      const pdfBuf = Buffer.from(await pdf.arrayBuffer());
      assert.equal(pdfBuf.subarray(0, 4).toString("ascii"), "%PDF");

      const unauth = await fetch(`${vUrl}/api/workspace/deployments`);
      assert.equal(unauth.status, 401);
    });
  } finally {
    await new Promise<void>((resolve, reject) =>
      vercelSrv.close((err) => (err ? reject(err) : resolve()))
    );
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Test runner error:", err);
  process.exit(1);
});

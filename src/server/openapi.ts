/**
 * ROLESCOPE NAVIGATOR — OpenAPI 3.0.3 Specification
 */

import { BRAND, LEGAL_CATALOG_VERSION, PRODUCT, RULE_VERSION, VERSION } from "../rolescope/index.js";

export function buildOpenApiSpec() {
  return {
    openapi: "3.0.3",
    info: {
      title: `${PRODUCT} API`,
      version: VERSION,
      description: `${BRAND} deterministic EU AI Act (Regulation (EU) 2024/1689) role and risk classification API. Active rule set: v${RULE_VERSION}. Legal catalog: v${LEGAL_CATALOG_VERSION}.`,
    },
    servers: [{ url: "/" }],
    paths: {
      "/api/health": {
        get: {
          summary: "Service health and active rule/catalog versions",
          responses: { "200": { description: "Healthy service metadata" } },
        },
      },
      "/api/openapi.json": {
        get: {
          summary: "OpenAPI 3.0.3 specification document",
          responses: { "200": { description: "OpenAPI JSON" } },
        },
      },
      "/api/scenarios": {
        get: {
          summary: "List canonical benchmark deployment scenarios",
          responses: { "200": { description: "Array of benchmark scenarios" } },
        },
      },
      "/api/legal/articles": {
        get: {
          summary: "List Regulation (EU) 2024/1689 legal catalog entries",
          responses: { "200": { description: "Catalog provisions separated by enacted law vs interpretation" } },
        },
      },
      "/api/classify": {
        post: {
          summary: "Classify a deployment context deterministically",
          responses: {
            "200": { description: "Structured ClassificationResult and Markdown decision log" },
            "400": { description: "Malformed JSON payload" },
          },
        },
      },
      "/api/classify/markdown": {
        post: {
          summary: "Classify and return raw Markdown decision log",
          responses: { "200": { description: "text/markdown decision log" } },
        },
      },
      "/api/compare": {
        post: {
          summary: "Compare two deployment contexts with rule-by-rule diff",
          responses: { "200": { description: "ComparisonResult" } },
        },
      },
      "/api/audit": {
        get: {
          summary: "Query SHA-256 hash-chained audit ledger (optional ?organisation=...&limit=...)",
          responses: { "200": { description: "Records and chain verification result" } },
        },
        post: {
          summary: "Append a validated governance event to the audit ledger",
          responses: { "201": { description: "Appended AuditRecord" } },
        },
      },
      "/api/audit/verify": {
        get: {
          summary: "Verify integrity of the SHA-256 audit hash chain",
          responses: { "200": { description: "AuditChainVerification" } },
        },
      },
      "/api/evidence/validate": {
        post: {
          summary: "Validate evidence MIME/size/URL and return SHA-256 digest without storing raw bytes",
          responses: {
            "200": { description: "Digest and validation timestamp" },
            "400": { description: "Rejected MIME type, size limit exceeded, or unsafe URL" },
          },
        },
      },
      "/api/reports/executive": {
        post: {
          summary: "Generate Executive Brief Markdown for a deployment",
          responses: { "200": { description: "Result + Executive Brief Markdown" } },
        },
      },
      "/api/reports/risk": {
        post: {
          summary: "Generate portfolio risk distribution, role breakdown, and compliance gap summary JSON",
          responses: { "200": { description: "PortfolioRiskReport JSON" } },
        },
      },
      "/api/reports/csv": {
        post: {
          summary: "Export formula-safe Excel-ready CSV register",
          responses: { "200": { description: "text/csv attachment" } },
        },
      },
      "/api/reports/docx": {
        post: {
          summary: "Generate single-deployment DOCX report",
          responses: { "200": { description: "OOXML .docx binary attachment" } },
        },
      },
      "/api/reports/pdf": {
        post: {
          summary: "Generate single-deployment PDF report",
          responses: { "200": { description: "PDF binary attachment" } },
        },
      },
      "/api/reports/master/docx": {
        post: {
          summary: "Generate consolidated Master Report DOCX",
          responses: { "200": { description: "OOXML .docx binary attachment" } },
        },
      },
      "/api/reports/master/pdf": {
        post: {
          summary: "Generate consolidated Master Report PDF",
          responses: { "200": { description: "PDF binary attachment" } },
        },
      },
      "/api/deliverables/{filename}": {
        get: {
          summary: "Download pre-generated allowlisted benchmark deliverable (.docx or .pdf)",
          parameters: [
            {
              name: "filename",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": { description: "Allowlisted binary deliverable" },
            "404": { description: "Unknown or disallowed file" },
          },
        },
      },
      "/api/auth/status": {
        get: {
          summary: "Authentication, store mode, and vault key mode status",
          responses: { "200": { description: "Status flags without secrets" } },
        },
      },
      "/api/auth/bootstrap": {
        post: {
          summary: "One-time first-run administrator setup (locks after claim)",
          responses: {
            "201": { description: "Initial org, admin account, and Bearer token" },
            "409": { description: "Already configured" },
          },
        },
      },
      "/api/auth/login": {
        post: {
          summary: "Sign in with email/password (scrypt) or configured ADMIN_PASSCODE",
          responses: {
            "200": { description: "Bearer session token and safe user object" },
            "401": { description: "Invalid credentials" },
          },
        },
      },
      "/api/auth/logout": {
        post: {
          summary: "Revoke the active Bearer session token",
          responses: { "200": { description: "Signed out" } },
        },
      },
      "/api/auth/me": {
        get: {
          summary: "Inspect the currently authenticated user and granted RBAC permissions",
          responses: {
            "200": { description: "Authenticated session details" },
            "401": { description: "Authentication required" },
          },
        },
      },
      "/api/auth/users": {
        get: {
          summary: "List workspace members scoped to organisation (org_admin only)",
          responses: { "200": { description: "Safe user list without password hashes" } },
        },
        post: {
          summary: "Provision a workspace member with scrypt-hashed password (org_admin only)",
          responses: { "201": { description: "Created safe user record" } },
        },
      },
      "/api/workspace/organisations": {
        get: {
          summary: "List accessible tenant organisations",
          responses: { "200": { description: "Scoped organisations" } },
        },
        post: {
          summary: "Provision a new tenant organisation (platform env admin only)",
          responses: { "201": { description: "Created organisation" } },
        },
      },
      "/api/workspace/deployments": {
        get: {
          summary: "List persistent deployments scoped to caller organisation",
          responses: { "200": { description: "Tenant-isolated deployments" } },
        },
        post: {
          summary: "Persist a classified deployment snapshot to tenant store",
          responses: { "201": { description: "Saved deployment version" } },
        },
      },
      "/api/workspace/tasks": {
        get: {
          summary: "List compliance tasks scoped to caller organisation",
          responses: { "200": { description: "Tenant-isolated tasks" } },
        },
        post: {
          summary: "Create a compliance task in caller organisation",
          responses: { "201": { description: "Created task" } },
        },
      },
      "/api/workspace/evidence": {
        get: {
          summary: "List evidence records scoped to caller organisation",
          responses: { "200": { description: "Tenant-isolated evidence records" } },
        },
      },
      "/api/vault/upload": {
        post: {
          summary: "Upload and encrypt raw evidence binary (AES-256-GCM at rest, org-scoped)",
          responses: {
            "201": { description: "Encrypted evidence record metadata" },
            "400": { description: "Rejected MIME type, size limit, or missing payload" },
            "401": { description: "Authentication required" },
          },
        },
      },
      "/api/vault/{id}/download": {
        get: {
          summary: "Decrypt and download org-scoped vault evidence binary with SHA-256 check",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": { description: "Decrypted file attachment" },
            "403": { description: "Cross-organisation access denied" },
            "404": { description: "Not found" },
          },
        },
      },
      "/api/vault/{id}": {
        delete: {
          summary: "Delete org-scoped vault evidence record and encrypted blob",
          responses: { "200": { description: "Deleted" } },
        },
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
        },
      },
    },
  };
}

/**
 * ROLESCOPE NAVIGATOR — Server-Side DOCX & PDF Report Generators
 * Produces genuine Office Open XML (.docx) and PDF (.pdf) documents
 * containing full classification metadata, reasoning traces, conflicts,
 * missing/unknown facts, gray zones, compliance tasks, and disclaimers.
 */

import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import PDFDocument from "pdfkit";
import {
  DEFAULT_DISCLAIMER,
  ENGINE_VERSION,
  RULE_VERSION,
  type ClassificationResult,
} from "./models.js";
import { LEGAL_CATALOG_VERSION, EUR_LEX_AI_ACT_URL } from "./legalKnowledge.js";

export interface ReportEvidenceRef {
  title: string;
  category?: string;
  filename?: string;
  sha256?: string;
  status?: string;
}

export interface SingleReportInput {
  result: ClassificationResult;
  evidence?: ReportEvidenceRef[];
  generated_at?: string;
  audit_summary?: {
    total_records: number;
    chain_valid: boolean;
  };
}

export interface MasterReportInput {
  organisation_scope?: string;
  deployments: ClassificationResult[];
  evidence_count: number;
  open_tasks_count: number;
  audit_summary?: {
    total_records: number;
    chain_valid: boolean;
  };
  generated_at?: string;
}

const ROLE_TEXT: Record<string, string> = {
  provider: "Provider",
  deployer: "Deployer",
  importer: "Importer",
  distributor: "Distributor",
  authorised_representative: "Authorised Representative",
  product_manufacturer: "Product Manufacturer",
  multiple: "Multiple Roles",
  unknown: "Unclassified",
};

const RISK_TEXT: Record<string, string> = {
  prohibited: "Prohibited (Art. 5)",
  high_risk: "High-Risk",
  limited_risk: "Limited-Risk",
  minimal_risk: "Minimal-Risk",
  unclassified: "Unclassified",
};

const CONF_TEXT: Record<string, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
  requires_legal_review: "Human Legal Review Required",
};

function label(map: Record<string, string>, key: string): string {
  return map[key] ?? key;
}

function safeText(v: string | null | undefined, fallback = "—"): string {
  const s = (v ?? "").trim();
  return s ? s : fallback;
}

/* ============================================================================
 * DOCX HELPERS
 * ==========================================================================*/

function cell(
  text: string,
  options?: { bold?: boolean; shaded?: boolean; widthPct?: number }
): TableCell {
  return new TableCell({
    width: options?.widthPct
      ? { size: options.widthPct, type: WidthType.PERCENTAGE }
      : undefined,
    shading: options?.shaded
      ? { type: ShadingType.CLEAR, fill: "F1F5F9" }
      : undefined,
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold: options?.bold ?? false,
            size: 18,
            font: "Calibri",
            color: "0F172A",
          }),
        ],
      }),
    ],
  });
}

function kvTable(rows: Array<[string, string]>): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
      left: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
      right: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
    },
    rows: rows.map(
      ([k, v]) =>
        new TableRow({
          children: [
            cell(k, { bold: true, shaded: true, widthPct: 34 }),
            cell(v, { widthPct: 66 }),
          ],
        })
    ),
  });
}

function sectionHeading(title: string): Paragraph {
  return new Paragraph({
    text: title,
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 100 },
  });
}

function bodyPara(text: string, opts?: { bold?: boolean; italic?: boolean; color?: string }): Paragraph {
  return new Paragraph({
    spacing: { after: 100 },
    children: [
      new TextRun({
        text,
        bold: opts?.bold,
        italics: opts?.italic,
        color: opts?.color ?? "1E293B",
        size: 20,
        font: "Calibri",
      }),
    ],
  });
}

export async function generateDeploymentDocx(
  input: SingleReportInput
): Promise<Buffer> {
  const { result } = input;
  const generatedAt = input.generated_at ?? new Date().toISOString();
  const evidence = (input.evidence ?? []).slice(0, 50);

  const children: Array<Paragraph | Table> = [
    new Paragraph({
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: "CLOUD DYNASTY · ROLESCOPE NAVIGATOR",
          bold: true,
          size: 18,
          color: "475569",
          font: "Calibri",
        }),
      ],
    }),
    new Paragraph({
      text: `EU AI Act Deployment Classification Report`,
      heading: HeadingLevel.TITLE,
      spacing: { after: 80 },
    }),
    bodyPara(
      `${safeText(result.system_name, "Untitled Deployment")} — ${safeText(result.organisation_name, "Unspecified Organisation")}`,
      { bold: true, color: "0F172A" }
    ),
    bodyPara(
      `Generated: ${generatedAt}  |  Engine: v${ENGINE_VERSION}  |  Rules: v${RULE_VERSION}  |  Legal Catalog: v${LEGAL_CATALOG_VERSION}`,
      { color: "64748B" }
    ),

    sectionHeading("1. Executive Verdict & Metadata"),
    kvTable([
      ["Deployment ID", safeText(result.deployment_id)],
      ["Result ID", safeText(result.result_id)],
      ["System Name", safeText(result.system_name, "Untitled")],
      ["Model Family", safeText(result.model_family)],
      ["Organisation", safeText(result.organisation_name, "Unspecified")],
      ["Classified At", safeText(result.classified_at)],
      ["Primary EU AI Act Role", label(ROLE_TEXT, result.role.primary_role)],
      [
        "Role Upgrade Triggered (Art. 25)",
        result.role.role_upgrade_triggered
          ? `Yes — ${safeText(result.role.upgrade_reasons.join("; "))}`
          : "No",
      ],
      ["Risk Classification", label(RISK_TEXT, result.risk.risk_tier)],
      [
        "Confidence / Review Status",
        `${label(CONF_TEXT, result.overall_confidence)}${result.requires_human_legal_review ? " (Escalated for Human Legal Review)" : ""}`,
      ],
      [
        "Annex III Areas",
        result.risk.annex_iii_areas.length > 0
          ? result.risk.annex_iii_areas.join(", ")
          : "None triggered",
      ],
      [
        "Art. 6(3) Derogation",
        result.risk.art_6_3_derogation_applied
          ? "Applied (requires Art. 49(2) registration & documentation)"
          : result.risk.profiling_override
          ? "Blocked by Profiling Override (remains High-Risk)"
          : "Not applied",
      ],
      [
        "Audit Ledger Integrity",
        input.audit_summary
          ? `${input.audit_summary.total_records} records · Chain ${input.audit_summary.chain_valid ? "VERIFIED" : "BROKEN"}`
          : "Not included",
      ],
    ]),

    sectionHeading("2. Fact Integrity, Conflicts & Missing Information"),
    kvTable([
      ["Confirmed Facts", String(result.fact_summary?.confirmed_count ?? 0)],
      ["Assumed Facts", String(result.fact_summary?.assumed_count ?? 0)],
      ["Inferred Steps", String(result.fact_summary?.inferred_count ?? 0)],
      ["Missing / Unknown Facts", String(result.fact_summary?.missing_count ?? 0)],
      ["Uncertain States", String(result.fact_summary?.uncertain_count ?? 0)],
      ["Detected Conflicts", String(result.conflicts.length)],
    ]),
  ];

  if (result.conflicts.length > 0) {
    children.push(bodyPara("Detected Fact Conflicts:", { bold: true }));
    for (const c of result.conflicts) {
      children.push(
        bodyPara(`[${c.id}] (${c.severity.toUpperCase()}) ${c.title} — ${c.description} (${c.resolution_hint})`, {
          color: "991B1B",
        })
      );
    }
  } else {
    children.push(bodyPara("No contradictory deployment facts detected."));
  }

  if (result.missing_facts.length > 0) {
    children.push(bodyPara("Missing or Explicitly Unknown Facts (Never silently treated as FALSE):", { bold: true }));
    for (const m of result.missing_facts) {
      children.push(
        bodyPara(`• ${m.label} [${m.field}] (${m.impact.toUpperCase()}) — ${m.why_needed}`, {
          color: "92400E",
        })
      );
    }
  }

  children.push(sectionHeading("3. Gray-Zone & Role-Upgrade Observations"));
  if (result.gray_zones_flagged.length > 0) {
    for (const gz of result.gray_zones_flagged) {
      children.push(
        bodyPara(`[${gz.code}] ${gz.title} (${gz.article}) — ${gz.guidance}`)
      );
    }
  } else {
    children.push(bodyPara("No practitioner gray-zone flags raised for this configuration."));
  }

  children.push(sectionHeading("4. Rule-by-Rule Reasoning Chain"));
  const logRows: TableRow[] = [
    new TableRow({
      children: [
        cell("Rule", { bold: true, shaded: true, widthPct: 10 }),
        cell("Stage / State", { bold: true, shaded: true, widthPct: 16 }),
        cell("Article", { bold: true, shaded: true, widthPct: 14 }),
        cell("Finding & Reasoning", { bold: true, shaded: true, widthPct: 44 }),
        cell("Confidence", { bold: true, shaded: true, widthPct: 16 }),
      ],
    }),
  ];
  for (const entry of result.decision_log) {
    logRows.push(
      new TableRow({
        children: [
          cell(entry.rule_id, { bold: true, widthPct: 10 }),
          cell(`v${entry.rule_version}\n${entry.fact_state}`, { widthPct: 16 }),
          cell(entry.legal_reference || "—", { widthPct: 14 }),
          cell(`${entry.observed_fact} — ${entry.conclusion}`, { widthPct: 44 }),
          cell(label(CONF_TEXT, entry.confidence), { widthPct: 16 }),
        ],
      })
    );
  }
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
        left: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
        right: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
        insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
        insideVertical: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
      },
      rows: logRows,
    })
  );

  children.push(sectionHeading("5. Recommended Compliance Actions"));
  if (result.recommended_tasks.length > 0) {
    for (const t of result.recommended_tasks) {
      children.push(
        bodyPara(
          `• [${t.priority.toUpperCase()}] ${t.title} (${t.article}) — Owner: ${t.owner_role}. ${t.description}`
        )
      );
    }
  } else {
    children.push(bodyPara("No mandatory tasks generated."));
  }

  children.push(sectionHeading("6. Evidence References & Digests"));
  if (evidence.length > 0) {
    for (const ev of evidence) {
      children.push(
        bodyPara(
          `• ${safeText(ev.title)} [${safeText(ev.status, "pending")}] — ${safeText(ev.filename, "metadata")} · SHA-256: ${safeText(ev.sha256).slice(0, 24)}…`
        )
      );
    }
  } else {
    children.push(
      bodyPara(
        "No evidence records were attached to this report export. Link verified supporting documentation in the Evidence Library."
      )
    );
  }

  children.push(sectionHeading("7. Authoritative Legal Source & Disclaimer"));
  children.push(
    bodyPara(
      `Primary Statutory Source: Regulation (EU) 2024/1689 (EU Artificial Intelligence Act), Official Journal 2024-07-12 — ${EUR_LEX_AI_ACT_URL}`
    )
  );
  children.push(bodyPara(result.disclaimer || DEFAULT_DISCLAIMER, { italic: true, color: "475569" }));
  children.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 200 },
      children: [
        new TextRun({
          text: `ROLESCOPE NAVIGATOR v${ENGINE_VERSION} · Cloud Dynasty`,
          size: 16,
          color: "64748B",
          font: "Calibri",
        }),
      ],
    })
  );

  const doc = new Document({
    creator: "Cloud Dynasty — ROLESCOPE NAVIGATOR",
    title: `EU AI Act Classification — ${safeText(result.system_name, "Deployment")}`,
    description: "Defensible deployment-level EU AI Act role and risk classification report.",
    sections: [{ children }],
  });

  return Packer.toBuffer(doc);
}

export async function generateMasterDocx(
  input: MasterReportInput
): Promise<Buffer> {
  const generatedAt = input.generated_at ?? new Date().toISOString();
  const counts = {
    total: input.deployments.length,
    prohibited: input.deployments.filter((d) => d.risk.risk_tier === "prohibited").length,
    high: input.deployments.filter((d) => d.risk.risk_tier === "high_risk").length,
    limited: input.deployments.filter((d) => d.risk.risk_tier === "limited_risk").length,
    minimal: input.deployments.filter((d) => d.risk.risk_tier === "minimal_risk").length,
    review: input.deployments.filter((d) => d.requires_human_legal_review).length,
    upgrades: input.deployments.filter((d) => d.role.role_upgrade_triggered).length,
  };

  const rows: TableRow[] = [
    new TableRow({
      children: [
        cell("Deployment", { bold: true, shaded: true, widthPct: 28 }),
        cell("Organisation", { bold: true, shaded: true, widthPct: 20 }),
        cell("Role", { bold: true, shaded: true, widthPct: 16 }),
        cell("Risk Tier", { bold: true, shaded: true, widthPct: 16 }),
        cell("Review / Conflicts", { bold: true, shaded: true, widthPct: 20 }),
      ],
    }),
  ];

  for (const d of input.deployments.slice(0, 100)) {
    rows.push(
      new TableRow({
        children: [
          cell(safeText(d.system_name, "Untitled"), { bold: true, widthPct: 28 }),
          cell(safeText(d.organisation_name, "Unspecified"), { widthPct: 20 }),
          cell(
            `${label(ROLE_TEXT, d.role.primary_role)}${d.role.role_upgrade_triggered ? " (Art. 25)" : ""}`,
            { widthPct: 16 }
          ),
          cell(label(RISK_TEXT, d.risk.risk_tier), { widthPct: 16 }),
          cell(
            `${d.requires_human_legal_review ? "Legal Review" : label(CONF_TEXT, d.overall_confidence)} · ${d.conflicts.length} conflict(s)`,
            { widthPct: 20 }
          ),
        ],
      })
    );
  }

  const doc = new Document({
    creator: "Cloud Dynasty — ROLESCOPE NAVIGATOR",
    title: "ROLESCOPE NAVIGATOR — Consolidated Governance & Audit Master Report",
    sections: [
      {
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: "INFINITY DYNASTY · CLOUD DYNASTY DELIVERABLE",
                bold: true,
                size: 18,
                color: "475569",
              }),
            ],
          }),
          new Paragraph({
            text: "ROLESCOPE NAVIGATOR — Enterprise AI Act Governance Master Report",
            heading: HeadingLevel.TITLE,
            spacing: { after: 100 },
          }),
          bodyPara(
            `Version: v${ENGINE_VERSION}  |  Rules: v${RULE_VERSION}  |  Legal Catalog: v${LEGAL_CATALOG_VERSION}  |  Scope: ${safeText(input.organisation_scope, "All Workspace Organisations")}  |  Generated: ${generatedAt}`,
            { color: "64748B" }
          ),
          sectionHeading("01. Executive Summary"),
          bodyPara(
            "ROLESCOPE NAVIGATOR is a deterministic, deployment-level EU AI Act (Regulation (EU) 2024/1689) role and risk classification platform built on Node.js 22, TypeScript, Express, React 18, Vite 6, and Tailwind CSS v4. It preserves all original rule IDs (R-01–R-08, R-G1, K-01–K-07) while adding conflict checks, explicit unknown-field handling, evidence hashing, tamper-evident audit logging, interactive dependency visualization, and binary DOCX/PDF reporting."
          ),
          kvTable([
            ["Tracked Deployments", String(counts.total)],
            ["Prohibited (Art. 5)", String(counts.prohibited)],
            ["High-Risk", String(counts.high)],
            ["Limited-Risk (Art. 50)", String(counts.limited)],
            ["Minimal-Risk", String(counts.minimal)],
            ["Art. 25 Role Upgrades", String(counts.upgrades)],
            ["Pending Legal Review", String(counts.review)],
            ["Registered Evidence Records", String(input.evidence_count)],
            ["Open Compliance Tasks", String(input.open_tasks_count)],
            [
              "Audit Ledger Integrity",
              input.audit_summary
                ? `${input.audit_summary.total_records} records · Chain ${input.audit_summary.chain_valid ? "VERIFIED" : "BROKEN"}`
                : "Unavailable",
            ],
          ]),
          sectionHeading("02. Activated Professional Team & Missing Expertise Discovered"),
          bodyPara("Activated disciplines: EU AI Act Regulatory Legal Specialist, Principal Full-Stack Architect, Deterministic Rule-Engine Engineer, Risk & Compliance Officer, Cybersecurity & Integrity Architect, Enterprise UI/UX & Visualization Designer, Technical Documentation Engineer, and QA/Audit Engineer."),
          bodyPara("Discovered supporting disciplines required prior to regulated production rollout: Data Protection Officer (GDPR / Art. 10 & DPIA alignment), Cloud Infrastructure / SRE Specialist (PostgreSQL/Cloud SQL & encrypted object storage), and External Accredited Legal Counsel (for Annex III edge cases and Art. 25 determinations)."),
          sectionHeading("03. System Architecture & Portfolio Classification Register"),
          bodyPara("Architecture separates deterministic engine logic (src/rolescope/*), shared Express factory (src/server/createApp.ts), append-only SHA-256 audit ledger (data/audit-ledger.jsonl), server-side binary exporters (docx, pdfkit), and a 17-view React 18 governance workbench. Client bundles never import node:crypto, docx, or pdfkit."),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
              left: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
              right: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
              insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
              insideVertical: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
            },
            rows,
          }),
          sectionHeading("04. Scenario & Stress Analysis Framework"),
          bodyPara("The interactive 6-Scenario Stress Lab executes real RoleScopeEngine evaluations across: (1) Normal baseline API deployment, (2) Optimistic narrow-task Art. 6(3) derogation, (3) Stress multi-deployment fine-tuning/rebrand upgrades, (4) Failure missing/unknown fact escalation, (5) Worst-Case Art. 5 prohibited practice / profiling override, and (6) Future Annex I product-safety transition (2027-08-02)."),
          sectionHeading("05. Safety, Security & Independent Audit (Levels A / B / C)"),
          bodyPara("• Level A — Deterministic Rule Integrity: R-01–R-08, R-G1, K-01–K-07 with versioned dependencies, conflict detection (C-01–C-05), and non-silent unknown-field escalation."),
          bodyPara("• Level B — Security & Data Integrity: Prototype-pollution stripping, strict MIME allowlist & 10 MB upload cap, http(s) URL validation, CSV formula escaping, append-only SHA-256 hash-chained audit ledger, rate limiting (120 req/min), and allowlisted deliverable downloads."),
          bodyPara("• Level C — Operational Honesty & Production Gaps: Workspace registry, evidence metadata, tasks, and RBAC preview currently execute in browser localStorage. Server-enforced SSO/OIDC authentication, multi-tenant PostgreSQL/Firestore storage, and encrypted object storage for raw evidence binaries require external cloud provisioning."),
          sectionHeading("06. Meta-Intelligence Improvement Register & Roadmap"),
          bodyPara("Priority 1 (Completed): Binary DOCX/PDF generation, append-only JSONL audit ledger, 6-Scenario Stress Lab, Registry sorting/pagination, and automated API/security tests."),
          bodyPara("Priority 2 (Next Production Milestone): Provision PostgreSQL (Cloud SQL) or Firestore with tenant-scoped security rules and migrate client registry/evidence/task records."),
          bodyPara("Priority 3 (Enterprise Governance): Integrate SSO/OIDC authentication with server-verified RBAC enforcement, encrypted object storage with malware scanning, and optional human-in-the-loop document summarisation."),
          sectionHeading("07. Authoritative Legal Source & Disclaimer"),
          bodyPara(`Official EU AI Act Text (Published 2024-07-12): ${EUR_LEX_AI_ACT_URL}`),
          bodyPara(DEFAULT_DISCLAIMER, { italic: true, color: "475569" }),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

/* ============================================================================
 * PDF HELPERS
 * ==========================================================================*/

function buildPdfBuffer(render: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 48,
      bufferPages: true,
      info: {
        Title: "ROLESCOPE NAVIGATOR Report",
        Author: "Cloud Dynasty",
        Creator: `ROLESCOPE NAVIGATOR v${ENGINE_VERSION}`,
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    render(doc);
    doc.end();
  });
}

function pdfHeading(doc: PDFKit.PDFDocument, text: string) {
  doc.moveDown(0.9);
  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .fillColor("#0F172A")
    .text(text);
  doc
    .moveTo(doc.page.margins.left, doc.y + 2)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y + 2)
    .lineWidth(0.5)
    .strokeColor("#CBD5E1")
    .stroke();
  doc.moveDown(0.45);
}

function pdfKeyValue(doc: PDFKit.PDFDocument, key: string, value: string) {
  const startY = doc.y;
  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .fillColor("#334155")
    .text(key, doc.page.margins.left, startY, { width: 170 });
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor("#0F172A")
    .text(value, doc.page.margins.left + 178, startY, {
      width: doc.page.width - doc.page.margins.left - doc.page.margins.right - 178,
    });
  doc.y = Math.max(doc.y, startY + 13);
}

export async function generateDeploymentPdf(
  input: SingleReportInput
): Promise<Buffer> {
  const { result } = input;
  const generatedAt = input.generated_at ?? new Date().toISOString();
  const evidence = (input.evidence ?? []).slice(0, 50);

  return buildPdfBuffer((doc) => {
    doc
      .font("Helvetica-Bold")
      .fontSize(9)
      .fillColor("#475569")
      .text("CLOUD DYNASTY · ROLESCOPE NAVIGATOR");
    doc.moveDown(0.2);
    doc
      .font("Helvetica-Bold")
      .fontSize(18)
      .fillColor("#0F172A")
      .text("EU AI Act Deployment Classification Report");
    doc.moveDown(0.15);
    doc
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor("#1E293B")
      .text(
        `${safeText(result.system_name, "Untitled Deployment")} — ${safeText(result.organisation_name, "Unspecified Organisation")}`
      );
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#64748B")
      .text(
        `Generated: ${generatedAt}  |  Engine: v${ENGINE_VERSION}  |  Rules: v${RULE_VERSION}  |  Legal Catalog: v${LEGAL_CATALOG_VERSION}`
      );

    pdfHeading(doc, "1. Executive Verdict & Metadata");
    pdfKeyValue(doc, "Deployment ID", safeText(result.deployment_id));
    pdfKeyValue(doc, "Result ID", safeText(result.result_id));
    pdfKeyValue(doc, "Model Family", safeText(result.model_family));
    pdfKeyValue(doc, "Classified At", safeText(result.classified_at));
    pdfKeyValue(doc, "Primary Role", label(ROLE_TEXT, result.role.primary_role));
    pdfKeyValue(
      doc,
      "Art. 25 Role Upgrade",
      result.role.role_upgrade_triggered
        ? `Yes — ${safeText(result.role.upgrade_reasons.join("; "))}`
        : "No"
    );
    pdfKeyValue(doc, "Risk Tier", label(RISK_TEXT, result.risk.risk_tier));
    pdfKeyValue(
      doc,
      "Confidence & Review",
      `${label(CONF_TEXT, result.overall_confidence)}${result.requires_human_legal_review ? " (Escalated)" : ""}`
    );
    pdfKeyValue(
      doc,
      "Annex III Areas",
      result.risk.annex_iii_areas.length > 0
        ? result.risk.annex_iii_areas.join(", ")
        : "None"
    );
    if (input.audit_summary) {
      pdfKeyValue(
        doc,
        "Audit Ledger Integrity",
        `${input.audit_summary.total_records} records · Chain ${input.audit_summary.chain_valid ? "VERIFIED" : "BROKEN"}`
      );
    }

    pdfHeading(doc, "2. Fact Integrity, Conflicts & Missing Facts");
    pdfKeyValue(
      doc,
      "Summary Counts",
      `Confirmed: ${result.fact_summary?.confirmed_count ?? 0}  ·  Assumed: ${result.fact_summary?.assumed_count ?? 0}  ·  Inferred: ${result.fact_summary?.inferred_count ?? 0}  ·  Missing: ${result.fact_summary?.missing_count ?? 0}  ·  Uncertain: ${result.fact_summary?.uncertain_count ?? 0}`
    );
    if (result.conflicts.length > 0) {
      doc.moveDown(0.3);
      doc.font("Helvetica-Bold").fontSize(9).fillColor("#991B1B").text("Detected Fact Conflicts:");
      for (const c of result.conflicts) {
        doc
          .font("Helvetica")
          .fontSize(8.5)
          .fillColor("#7F1D1D")
          .text(`• [${c.id}] (${c.severity.toUpperCase()}) ${c.title}: ${c.description}`);
      }
    }
    if (result.missing_facts.length > 0) {
      doc.moveDown(0.3);
      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor("#92400E")
        .text("Missing or Explicitly Unknown Facts (never silently treated as FALSE):");
      for (const m of result.missing_facts) {
        doc
          .font("Helvetica")
          .fontSize(8.5)
          .fillColor("#78350F")
          .text(`• ${m.label} [${m.field}] (${m.impact.toUpperCase()}): ${m.why_needed}`);
      }
    }

    pdfHeading(doc, "3. Rule-by-Rule Reasoning Chain");
    for (const entry of result.decision_log) {
      if (doc.y > doc.page.height - 95) doc.addPage();
      doc
        .font("Helvetica-Bold")
        .fontSize(8.5)
        .fillColor("#0F172A")
        .text(
          `${entry.rule_id} (v${entry.rule_version})  |  ${entry.legal_reference || "—"}  |  State: ${entry.fact_state}  |  Confidence: ${label(CONF_TEXT, entry.confidence)}`
        );
      doc
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor("#334155")
        .text(`${entry.observed_fact} — ${entry.conclusion}`);
      doc.moveDown(0.35);
    }

    pdfHeading(doc, "4. Recommended Compliance Tasks");
    if (result.recommended_tasks.length > 0) {
      for (const t of result.recommended_tasks) {
        if (doc.y > doc.page.height - 70) doc.addPage();
        doc
          .font("Helvetica")
          .fontSize(8.5)
          .fillColor("#1E293B")
          .text(
            `• [${t.priority.toUpperCase()}] ${t.title} (${t.article}) — Owner: ${t.owner_role}. ${t.description}`
          );
      }
    } else {
      doc.font("Helvetica").fontSize(8.5).fillColor("#475569").text("No mandatory tasks generated.");
    }

    pdfHeading(doc, "5. Evidence References");
    if (evidence.length > 0) {
      for (const ev of evidence) {
        doc
          .font("Helvetica")
          .fontSize(8.5)
          .fillColor("#1E293B")
          .text(
            `• ${safeText(ev.title)} [${safeText(ev.status, "pending")}] — ${safeText(ev.filename, "metadata")} · SHA-256: ${safeText(ev.sha256).slice(0, 24)}…`
          );
      }
    } else {
      doc
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor("#475569")
        .text("No evidence records attached to this export.");
    }

    pdfHeading(doc, "6. Authoritative Source & Legal Disclaimer");
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#334155")
      .text(`Regulation (EU) 2024/1689 (EU AI Act): ${EUR_LEX_AI_ACT_URL}`);
    doc.moveDown(0.25);
    doc
      .font("Helvetica-Oblique")
      .fontSize(8)
      .fillColor("#475569")
      .text(result.disclaimer || DEFAULT_DISCLAIMER);
  });
}

export async function generateMasterPdf(
  input: MasterReportInput
): Promise<Buffer> {
  const generatedAt = input.generated_at ?? new Date().toISOString();
  const counts = {
    total: input.deployments.length,
    prohibited: input.deployments.filter((d) => d.risk.risk_tier === "prohibited").length,
    high: input.deployments.filter((d) => d.risk.risk_tier === "high_risk").length,
    limited: input.deployments.filter((d) => d.risk.risk_tier === "limited_risk").length,
    minimal: input.deployments.filter((d) => d.risk.risk_tier === "minimal_risk").length,
    review: input.deployments.filter((d) => d.requires_human_legal_review).length,
    upgrades: input.deployments.filter((d) => d.role.role_upgrade_triggered).length,
  };

  return buildPdfBuffer((doc) => {
    doc
      .font("Helvetica-Bold")
      .fontSize(9)
      .fillColor("#475569")
      .text("INFINITY DYNASTY · CLOUD DYNASTY DELIVERABLE");
    doc.moveDown(0.2);
    doc
      .font("Helvetica-Bold")
      .fontSize(17)
      .fillColor("#0F172A")
      .text("ROLESCOPE NAVIGATOR — Governance Master Report");
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#64748B")
      .text(
        `Version: v${ENGINE_VERSION}  |  Rules: v${RULE_VERSION}  |  Legal Catalog: v${LEGAL_CATALOG_VERSION}  |  Scope: ${safeText(input.organisation_scope, "All Workspace Organisations")}  |  Generated: ${generatedAt}`
      );

    pdfHeading(doc, "01. Executive Summary");
    pdfKeyValue(doc, "Tracked Deployments", String(counts.total));
    pdfKeyValue(doc, "Prohibited (Art. 5)", String(counts.prohibited));
    pdfKeyValue(doc, "High-Risk", String(counts.high));
    pdfKeyValue(doc, "Limited-Risk (Art. 50)", String(counts.limited));
    pdfKeyValue(doc, "Minimal-Risk", String(counts.minimal));
    pdfKeyValue(doc, "Art. 25 Role Upgrades", String(counts.upgrades));
    pdfKeyValue(doc, "Pending Legal Review", String(counts.review));
    pdfKeyValue(doc, "Evidence Records", String(input.evidence_count));
    pdfKeyValue(doc, "Open Compliance Tasks", String(input.open_tasks_count));
    if (input.audit_summary) {
      pdfKeyValue(
        doc,
        "Audit Ledger Integrity",
        `${input.audit_summary.total_records} records · Chain ${input.audit_summary.chain_valid ? "VERIFIED" : "BROKEN"}`
      );
    }

    pdfHeading(doc, "02. Activated Team & Discovered Supporting Expertise");
    doc.font("Helvetica").fontSize(8.5).fillColor("#1E293B").text(
      "Activated: EU AI Act Legal Specialist, Principal Full-Stack Architect, Deterministic Rule-Engine Engineer, Risk & Compliance Officer, Cybersecurity Architect, Enterprise UI/UX Designer, Documentation Engineer, QA/Audit Engineer."
    );
    doc.moveDown(0.15);
    doc.text(
      "Discovered for production: Data Protection Officer (GDPR / Art. 10), Cloud SRE/Database Engineer (PostgreSQL/Firestore), Accredited External Legal Counsel."
    );

    pdfHeading(doc, "03. Portfolio Classification Register");
    for (const d of input.deployments.slice(0, 100)) {
      if (doc.y > doc.page.height - 65) doc.addPage();
      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor("#0F172A")
        .text(`${safeText(d.system_name, "Untitled")} (${safeText(d.organisation_name, "Unspecified")})`);
      doc
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor("#334155")
        .text(
          `Role: ${label(ROLE_TEXT, d.role.primary_role)}${d.role.role_upgrade_triggered ? " [Art. 25]" : ""}  ·  Risk: ${label(RISK_TEXT, d.risk.risk_tier)}  ·  Review: ${d.requires_human_legal_review ? "Required" : label(CONF_TEXT, d.overall_confidence)}  ·  Conflicts: ${d.conflicts.length}  ·  Missing: ${d.missing_facts.length}`
        );
      doc.moveDown(0.25);
    }

    pdfHeading(doc, "04. 6-Scenario Stress Analysis Framework");
    doc.font("Helvetica").fontSize(8.5).fillColor("#1E293B").text(
      "Evaluates Normal (API Deployer), Optimistic (Art. 6(3) narrow-task exit), Stress (Art. 25 fine-tuning/rebrand), Failure (unknown/missing facts escalation), Worst-Case (Art. 5 ban / profiling override), and Future (2027 Annex I transition) using the live deterministic engine."
    );

    pdfHeading(doc, "05. Safety, Security & Independent Audit (Levels A / B / C)");
    doc.font("Helvetica").fontSize(8.5).fillColor("#1E293B").text(
      "• Level A (Rule Engine): Deterministic R-01–R-08, R-G1, K-01–K-07 rules with versioned dependencies, conflict checks (C-01–C-05), and explicit unknown-field handling."
    );
    doc.moveDown(0.15);
    doc.text(
      "• Level B (Security & Integrity): Input sanitization, MIME allowlist & 10 MB cap, http(s) URL validation, CSV formula escaping, append-only SHA-256 hash-chained audit ledger, rate limiting, and allowlisted deliverable routes."
    );
    doc.moveDown(0.15);
    doc.text(
      "• Level C (Production Honesty): Client workspace data uses localStorage and RBAC is a preview matrix. Regulated production requires PostgreSQL/Firestore persistence, SSO/OIDC authentication, and encrypted object storage for evidence binaries."
    );

    pdfHeading(doc, "06. Authoritative Source & Disclaimer");
    doc.font("Helvetica").fontSize(8).fillColor("#334155").text(`Official EU AI Act (2024-07-12): ${EUR_LEX_AI_ACT_URL}`);
    doc.moveDown(0.2);
    doc.font("Helvetica-Oblique").fontSize(8).fillColor("#475569").text(DEFAULT_DISCLAIMER);
  });
}

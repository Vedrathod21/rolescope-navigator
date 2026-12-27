/**
 * Generates real verified DOCX and PDF Master Report deliverables on disk
 * under docs/deliverables/ from the authoritative RoleScopeEngine benchmark scenarios.
 */

import fs from "node:fs";
import path from "node:path";
import {
  AuditLedger,
  DEMO_SCENARIOS,
  RoleScopeEngine,
  RULE_VERSION,
  VERSION,
  generateMasterDocx,
  generateMasterPdf,
} from "../src/rolescope/index.js";

async function main() {
  const engine = new RoleScopeEngine();
  const auditLedger = new AuditLedger();

  auditLedger.append({
    action: "deliverable.generated",
    actor: "infinity-dynasty-build",
    organisation: "Cloud Dynasty",
    entity_type: "system",
    entity_id: `master-v${VERSION}`,
    summary: `Generated benchmark master report from ${DEMO_SCENARIOS.length} canonical scenarios.`,
    engine_version: VERSION,
    rule_version: RULE_VERSION,
  });

  const deployments = DEMO_SCENARIOS.map((s) => engine.classify(s.context));
  const chain = auditLedger.verifyChain();
  const outDir = path.resolve(process.cwd(), "docs", "deliverables");
  fs.mkdirSync(outDir, { recursive: true });

  const input = {
    organisation_scope: "Canonical Benchmark Portfolio (6 Scenarios)",
    deployments,
    evidence_count: 0,
    open_tasks_count: deployments.reduce(
      (sum, d) => sum + d.recommended_tasks.length,
      0
    ),
    audit_summary: {
      total_records: chain.total_records,
      chain_valid: chain.valid,
    },
  };

  const docxBuf = await generateMasterDocx(input);
  const pdfBuf = await generateMasterPdf(input);

  const docxPath = path.join(
    outDir,
    "rolescope-navigator-infinity-dynasty-report.docx"
  );
  const pdfPath = path.join(
    outDir,
    "rolescope-navigator-infinity-dynasty-report.pdf"
  );

  fs.writeFileSync(docxPath, docxBuf);
  fs.writeFileSync(pdfPath, pdfBuf);

  console.log(`Generated ${docxPath} (${docxBuf.length} bytes)`);
  console.log(`Generated ${pdfPath} (${pdfBuf.length} bytes)`);
}

main().catch((err) => {
  console.error("Failed to generate deliverables:", err);
  process.exit(1);
});

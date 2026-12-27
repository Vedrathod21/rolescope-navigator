/**
 * ROLESCOPE NAVIGATOR
 * Cloud Dynasty · Deployment-level EU AI Act Role & Risk Classification Engine
 *
 * Beyond Boundaries. Beyond Time.
 */

export const VERSION = "2.0.0";
export const BRAND = "Cloud Dynasty";
export const PRODUCT = "ROLESCOPE NAVIGATOR";

export {
  AIActRole,
  RiskTier,
  ConfidenceLevel,
  AnnexIIIArea,
  DEFAULT_DISCLAIMER,
  ENGINE_VERSION,
  RULE_VERSION,
  createDeploymentContext,
  formatDecisionLogMarkdown,
  formatExecutiveReportMarkdown,
  formatRegistryCsv,
} from "./models.js";

export type {
  DeploymentContext,
  DecisionLogEntry,
  FactState,
  FactConflict,
  MissingFactItem,
  FactSummary,
  ComplianceTaskTemplate,
  GrayZoneFlag,
  RoleClassification,
  RiskClassification,
  ClassificationResult,
  ComparisonResult,
  ComparisonRuleDiff,
} from "./models.js";

export { RoleScopeEngine } from "./engine.js";
export { DEMO_SCENARIOS } from "./demoScenarios.js";
export type { DemoScenario } from "./demoScenarios.js";
export {
  LEGAL_PROVISIONS,
  LEGAL_CATALOG_VERSION,
  EUR_LEX_AI_ACT_URL,
  getProvisionsForRule,
} from "./legalKnowledge.js";
export type { LegalProvision, LegalSourceStatus } from "./legalKnowledge.js";
export { AuditLedger } from "./audit.js";
export type { AuditRecord, AuditChainVerification } from "./audit.js";
export {
  ALLOWED_EVIDENCE_MIME_TYPES,
  MAX_EVIDENCE_BYTES,
  sanitizePlainObject,
  isSafeHttpUrl,
  csvEscape,
} from "./validation.js";
export {
  generateDeploymentDocx,
  generateDeploymentPdf,
  generateMasterDocx,
  generateMasterPdf,
} from "./reports.js";
export type {
  MasterReportInput,
  ReportEvidenceRef,
  SingleReportInput,
} from "./reports.js";


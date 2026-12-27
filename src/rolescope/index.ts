/**
 * ROLESCOPE NAVIGATOR
 * Cloud Dynasty · Deployment-level EU AI Act Role & Risk Classification Engine
 *
 * Beyond Boundaries. Beyond Time.
 */

export const VERSION = "1.0.0";
export const BRAND = "Cloud Dynasty";
export const PRODUCT = "ROLESCOPE NAVIGATOR";

export {
  AIActRole,
  RiskTier,
  ConfidenceLevel,
  AnnexIIIArea,
  DEFAULT_DISCLAIMER,
  createDeploymentContext,
  formatDecisionLogMarkdown,
} from "./models.js";

export type {
  DeploymentContext,
  DecisionLogEntry,
  RoleClassification,
  RiskClassification,
  ClassificationResult,
} from "./models.js";

export { RoleScopeEngine } from "./engine.js";
export { DEMO_SCENARIOS } from "./demoScenarios.js";
export type { DemoScenario } from "./demoScenarios.js";

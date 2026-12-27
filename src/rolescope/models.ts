/**
 * ROLESCOPE NAVIGATOR — Data Models
 * Cloud Dynasty | Eternal · Celestial · Sovereign · Intelligent
 */

import crypto from "node:crypto";
import { csvEscape } from "./validation.js";

export const RULE_VERSION = "2026.02-eu-ai-act-1.0";
export const ENGINE_VERSION = "2.0.0";

export type FactState =
  | "confirmed"
  | "missing"
  | "assumed"
  | "inferred"
  | "uncertain";

export interface FactConflict {
  id: string;
  severity: "high" | "medium";
  title: string;
  description: string;
  fields: string[];
  resolution_hint: string;
}

export interface MissingFactItem {
  field: string;
  label: string;
  why_needed: string;
  article: string;
  impact: "critical" | "recommended";
}

export interface FactSummary {
  confirmed_count: number;
  missing_count: number;
  assumed_count: number;
  inferred_count: number;
  uncertain_count: number;
}

export interface ComplianceTaskTemplate {
  id: string;
  title: string;
  article: string;
  priority: "critical" | "high" | "medium" | "low";
  owner_role: string;
  description: string;
}

export enum AIActRole {
  PROVIDER = "provider",
  DEPLOYER = "deployer",
  IMPORTER = "importer",
  DISTRIBUTOR = "distributor",
  AUTHORISED_REPRESENTATIVE = "authorised_representative",
  PRODUCT_MANUFACTURER = "product_manufacturer",
  UNKNOWN = "unknown",
  MULTIPLE = "multiple", // organisation holds more than one role
}

export enum RiskTier {
  PROHIBITED = "prohibited", // Art. 5
  HIGH_RISK = "high_risk", // Art. 6 + Annex I / Annex III
  LIMITED_RISK = "limited_risk", // Art. 50 transparency
  MINIMAL_RISK = "minimal_risk", // default / no specific obligations
  UNCLASSIFIED = "unclassified",
}

export enum ConfidenceLevel {
  HIGH = "high",
  MEDIUM = "medium",
  LOW = "low",
  REQUIRES_LEGAL_REVIEW = "requires_legal_review",
}

export enum AnnexIIIArea {
  BIOMETRICS = "1_biometrics",
  CRITICAL_INFRASTRUCTURE = "2_critical_infrastructure",
  EDUCATION = "3_education_vocational_training",
  EMPLOYMENT = "4_employment_workers_management",
  ESSENTIAL_SERVICES = "5_essential_private_public_services",
  LAW_ENFORCEMENT = "6_law_enforcement",
  MIGRATION = "7_migration_asylum_border",
  JUSTICE = "8_administration_justice_democratic",
  NONE = "none",
}

export interface DeploymentContext {
  // Identity
  deployment_id: string;
  system_name: string;
  model_family: string;
  organisation_name: string;
  assessment_date: string;

  // Development & Market placement
  developed_by_org: boolean;
  commissioned_development: boolean; // "has it developed"
  places_on_market_under_own_name: boolean;
  puts_into_service_under_own_name: boolean;
  uses_under_own_authority: boolean;
  personal_non_professional_use: boolean;

  // Supply chain
  org_established_in_eu: boolean;
  provider_established_outside_eu: boolean;
  makes_available_on_eu_market: boolean;
  is_reseller_or_marketplace: boolean;
  has_written_mandate_from_provider: boolean;

  // Article 25 triggers (role upgrade to provider)
  puts_own_name_or_trademark_on_system: boolean;
  makes_substantial_modification: boolean;
  changes_intended_purpose: boolean;
  system_remains_or_becomes_high_risk_after_change: boolean;

  // Intended purpose & use context (for risk)
  intended_purpose: string;
  use_sector: string; // free text + mapped later
  interacts_directly_with_natural_persons: boolean;
  generates_or_manipulates_content: boolean;
  performs_emotion_recognition: boolean;
  performs_biometric_categorisation: boolean;
  performs_remote_biometric_identification: boolean;
  is_safety_component_of_product: boolean;
  product_requires_third_party_conformity: boolean;
  product_under_annex_i_legislation: boolean;

  // Annex III specific signals
  used_for_recruitment_or_selection: boolean;
  used_for_worker_management_or_evaluation: boolean;
  used_for_credit_scoring_or_creditworthiness: boolean;
  used_for_insurance_pricing_life_health: boolean;
  used_for_access_to_education: boolean;
  used_for_evaluation_of_learning_outcomes: boolean;
  used_for_public_benefits_eligibility: boolean;
  used_for_emergency_dispatch_or_triage: boolean;
  used_in_law_enforcement: boolean;
  used_in_migration_asylum_border: boolean;
  used_in_administration_of_justice: boolean;
  used_as_safety_component_critical_infra: boolean;

  // Article 6(3) derogation signals
  performs_narrow_procedural_task: boolean;
  improves_previously_completed_human_activity: boolean;
  detects_decision_patterns_without_replacing: boolean;
  performs_preparatory_task_only: boolean;
  performs_profiling_of_natural_persons: boolean;
  poses_significant_risk_of_harm: boolean | null; // null = unknown

  // Prohibited practice signals (Art. 5) — high-level flags
  social_scoring: boolean;
  subliminal_or_manipulative_techniques: boolean;
  exploitation_of_vulnerabilities: boolean;
  untargeted_facial_image_scraping: boolean;
  real_time_remote_biometric_id_public_spaces: boolean;
  emotion_recognition_workplace_or_education: boolean;

  // Free-form notes for the decision log
  notes: string;
  assessor: string;

  // v2.0.0 provenance & evidence linking
  unknown_fields: string[];
  evidence_ids: string[];
}

export function createDeploymentContext(
  partial: Partial<DeploymentContext> = {}
): DeploymentContext {
  return {
    deployment_id: partial.deployment_id || crypto.randomUUID(),
    system_name: partial.system_name ?? "",
    model_family: partial.model_family ?? "",
    organisation_name: partial.organisation_name ?? "",
    assessment_date: partial.assessment_date || new Date().toISOString(),

    developed_by_org: Boolean(partial.developed_by_org),
    commissioned_development: Boolean(partial.commissioned_development),
    places_on_market_under_own_name: Boolean(
      partial.places_on_market_under_own_name
    ),
    puts_into_service_under_own_name: Boolean(
      partial.puts_into_service_under_own_name
    ),
    uses_under_own_authority:
      partial.uses_under_own_authority !== undefined
        ? Boolean(partial.uses_under_own_authority)
        : true,
    personal_non_professional_use: Boolean(
      partial.personal_non_professional_use
    ),

    org_established_in_eu:
      partial.org_established_in_eu !== undefined
        ? Boolean(partial.org_established_in_eu)
        : true,
    provider_established_outside_eu: Boolean(
      partial.provider_established_outside_eu
    ),
    makes_available_on_eu_market: Boolean(partial.makes_available_on_eu_market),
    is_reseller_or_marketplace: Boolean(partial.is_reseller_or_marketplace),
    has_written_mandate_from_provider: Boolean(
      partial.has_written_mandate_from_provider
    ),

    puts_own_name_or_trademark_on_system: Boolean(
      partial.puts_own_name_or_trademark_on_system
    ),
    makes_substantial_modification: Boolean(
      partial.makes_substantial_modification
    ),
    changes_intended_purpose: Boolean(partial.changes_intended_purpose),
    system_remains_or_becomes_high_risk_after_change: Boolean(
      partial.system_remains_or_becomes_high_risk_after_change
    ),

    intended_purpose: partial.intended_purpose ?? "",
    use_sector: partial.use_sector ?? "",
    interacts_directly_with_natural_persons: Boolean(
      partial.interacts_directly_with_natural_persons
    ),
    generates_or_manipulates_content: Boolean(
      partial.generates_or_manipulates_content
    ),
    performs_emotion_recognition: Boolean(partial.performs_emotion_recognition),
    performs_biometric_categorisation: Boolean(
      partial.performs_biometric_categorisation
    ),
    performs_remote_biometric_identification: Boolean(
      partial.performs_remote_biometric_identification
    ),
    is_safety_component_of_product: Boolean(
      partial.is_safety_component_of_product
    ),
    product_requires_third_party_conformity: Boolean(
      partial.product_requires_third_party_conformity
    ),
    product_under_annex_i_legislation: Boolean(
      partial.product_under_annex_i_legislation
    ),

    used_for_recruitment_or_selection: Boolean(
      partial.used_for_recruitment_or_selection
    ),
    used_for_worker_management_or_evaluation: Boolean(
      partial.used_for_worker_management_or_evaluation
    ),
    used_for_credit_scoring_or_creditworthiness: Boolean(
      partial.used_for_credit_scoring_or_creditworthiness
    ),
    used_for_insurance_pricing_life_health: Boolean(
      partial.used_for_insurance_pricing_life_health
    ),
    used_for_access_to_education: Boolean(partial.used_for_access_to_education),
    used_for_evaluation_of_learning_outcomes: Boolean(
      partial.used_for_evaluation_of_learning_outcomes
    ),
    used_for_public_benefits_eligibility: Boolean(
      partial.used_for_public_benefits_eligibility
    ),
    used_for_emergency_dispatch_or_triage: Boolean(
      partial.used_for_emergency_dispatch_or_triage
    ),
    used_in_law_enforcement: Boolean(partial.used_in_law_enforcement),
    used_in_migration_asylum_border: Boolean(
      partial.used_in_migration_asylum_border
    ),
    used_in_administration_of_justice: Boolean(
      partial.used_in_administration_of_justice
    ),
    used_as_safety_component_critical_infra: Boolean(
      partial.used_as_safety_component_critical_infra
    ),

    performs_narrow_procedural_task: Boolean(
      partial.performs_narrow_procedural_task
    ),
    improves_previously_completed_human_activity: Boolean(
      partial.improves_previously_completed_human_activity
    ),
    detects_decision_patterns_without_replacing: Boolean(
      partial.detects_decision_patterns_without_replacing
    ),
    performs_preparatory_task_only: Boolean(
      partial.performs_preparatory_task_only
    ),
    performs_profiling_of_natural_persons: Boolean(
      partial.performs_profiling_of_natural_persons
    ),
    poses_significant_risk_of_harm:
      partial.poses_significant_risk_of_harm === undefined
        ? null
        : partial.poses_significant_risk_of_harm,

    social_scoring: Boolean(partial.social_scoring),
    subliminal_or_manipulative_techniques: Boolean(
      partial.subliminal_or_manipulative_techniques
    ),
    exploitation_of_vulnerabilities: Boolean(
      partial.exploitation_of_vulnerabilities
    ),
    untargeted_facial_image_scraping: Boolean(
      partial.untargeted_facial_image_scraping
    ),
    real_time_remote_biometric_id_public_spaces: Boolean(
      partial.real_time_remote_biometric_id_public_spaces
    ),
    emotion_recognition_workplace_or_education: Boolean(
      partial.emotion_recognition_workplace_or_education
    ),

    notes: partial.notes ?? "",
    assessor: partial.assessor ?? "",
    unknown_fields: Array.isArray(partial.unknown_fields)
      ? partial.unknown_fields.filter((f): f is string => typeof f === "string")
      : [],
    evidence_ids: Array.isArray(partial.evidence_ids)
      ? partial.evidence_ids.filter((id): id is string => typeof id === "string")
      : [],
  };
}

export interface DecisionLogEntry {
  step_id: string;
  timestamp: string;
  rule_id: string;
  rule_version: string;
  legal_reference: string;
  question: string;
  observed_fact: string;
  conclusion: string;
  confidence: ConfidenceLevel;
  confidence_reason: string;
  fact_state: FactState;
  depends_on: string[];
  weight: number;
  evidence: string[];
}

export interface RoleClassification {
  primary_role: AIActRole;
  secondary_roles: AIActRole[];
  role_upgrade_triggered: boolean;
  upgrade_reasons: string[];
  confidence: ConfidenceLevel;
  rationale_summary: string;
  applicable_articles: string[];
}

export interface RiskClassification {
  risk_tier: RiskTier;
  annex_iii_areas: AnnexIIIArea[];
  annex_i_route: boolean;
  art_6_3_derogation_applied: boolean;
  art_6_3_conditions_met: string[];
  profiling_override: boolean;
  confidence: ConfidenceLevel;
  rationale_summary: string;
  applicable_articles: string[];
  transparency_obligations_apply: boolean;
}

export interface GrayZoneFlag {
  code: string;
  title: string;
  article: string;
  guidance: string;
}

export interface ClassificationResult {
  result_id: string;
  deployment_id: string;
  system_name: string;
  model_family: string;
  organisation_name: string;
  classified_at: string;
  engine_version: string;
  rule_version: string;
  role: RoleClassification;
  risk: RiskClassification;
  decision_log: DecisionLogEntry[];
  gray_zones_flagged: GrayZoneFlag[];
  conflicts: FactConflict[];
  missing_facts: MissingFactItem[];
  fact_summary: FactSummary;
  recommended_tasks: ComplianceTaskTemplate[];
  evidence_ids: string[];
  overall_confidence: ConfidenceLevel;
  recommendations: string[];
  requires_human_legal_review: boolean;
  disclaimer: string;
}

export interface ComparisonRuleDiff {
  rule_id: string;
  legal_reference: string;
  status: "same" | "changed" | "only_a" | "only_b";
  conclusion_a: string | null;
  conclusion_b: string | null;
  observed_a: string | null;
  observed_b: string | null;
}

export interface ComparisonResult {
  deployment_a: ClassificationResult;
  deployment_b: ClassificationResult;
  same_model_family: boolean;
  role_changed: boolean;
  risk_changed: boolean;
  legal_review_changed: boolean;
  added_articles_in_b: string[];
  removed_articles_in_b: string[];
  new_recommendations_in_b: string[];
  rule_diffs: ComparisonRuleDiff[];
}

export const DEFAULT_DISCLAIMER =
  "This classification is an automated decision-support output based on the " +
  "facts supplied in the DeploymentContext and the text of Regulation (EU) 2024/1689 " +
  "(AI Act) as publicly available. It does not constitute legal advice. " +
  "Final role and risk determinations for regulated activity must be confirmed " +
  "by qualified legal counsel familiar with the specific deployment facts and " +
  "any applicable national implementing measures.";

export function formatDecisionLogMarkdown(result: ClassificationResult): string {
  const lines: string[] = [
    "# ROLESCOPE NAVIGATOR — Decision Log",
    `**System:** ${result.system_name}`,
    ...(result.model_family
      ? [`**Underlying Model / Family:** ${result.model_family}`]
      : []),
    `**Organisation:** ${result.organisation_name}`,
    `**Deployment ID:** ${result.deployment_id}`,
    `**Result ID:** ${result.result_id}`,
    `**Classified at:** ${result.classified_at}`,
    `**Engine:** v${result.engine_version}`,
    "",
    "## Final Classification",
    `- **Primary Role:** \`${result.role.primary_role}\``,
    `- **Risk Tier:** \`${result.risk.risk_tier}\``,
    `- **Overall Confidence:** \`${result.overall_confidence}\``,
    `- **Rule Version:** \`${result.rule_version}\``,
    `- **Human Legal Review Required:** ${result.requires_human_legal_review ? "YES" : "No"}`,
    "",
    "## Fact Integrity Summary",
    `- Confirmed: ${result.fact_summary.confirmed_count} · Missing: ${result.fact_summary.missing_count} · Uncertain: ${result.fact_summary.uncertain_count} · Conflicts: ${result.conflicts.length}`,
    "",
    "## Reasoning Chain",
    "",
  ];

  result.decision_log.forEach((entry, index) => {
    lines.push(
      `### Step ${index + 1} — \`${entry.rule_id}\` (v${entry.rule_version})`,
      `- **Legal reference:** ${entry.legal_reference}`,
      `- **Fact state:** ${entry.fact_state}`,
      `- **Question:** ${entry.question}`,
      `- **Observed fact:** ${entry.observed_fact}`,
      `- **Conclusion:** ${entry.conclusion}`,
      `- **Confidence:** ${entry.confidence} (${entry.confidence_reason})`,
      ""
    );
  });

  if (result.conflicts.length > 0) {
    lines.push("## Conflicting Facts Detected");
    for (const c of result.conflicts) {
      lines.push(`- **[${c.severity.toUpperCase()}] ${c.title}:** ${c.description}`);
    }
    lines.push("");
  }

  if (result.missing_facts.length > 0) {
    lines.push("## Missing Information");
    for (const m of result.missing_facts) {
      lines.push(`- **${m.label}** (${m.article}): ${m.why_needed}`);
    }
    lines.push("");
  }

  if (result.recommendations.length > 0) {
    lines.push("## Recommendations");
    for (const r of result.recommendations) {
      lines.push(`- ${r}`);
    }
    lines.push("");
  }

  lines.push(
    "---",
    result.disclaimer,
    "",
    "*Cloud Dynasty · ROLESCOPE NAVIGATOR · Beyond Boundaries. Beyond Time.*"
  );

  return lines.join("\n");
}

export function formatExecutiveReportMarkdown(
  result: ClassificationResult
): string {
  const lines: string[] = [
    "# ROLESCOPE NAVIGATOR — Executive Compliance Brief",
    `**System:** ${result.system_name || "Untitled deployment"}`,
    `**Model Family:** ${result.model_family || "Not specified"}`,
    `**Organisation:** ${result.organisation_name || "Not specified"}`,
    `**Assessment Date:** ${result.classified_at}`,
    `**Engine:** v${result.engine_version} · **Rule Set:** v${result.rule_version}`,
    "",
    "## Executive Verdict",
    `- **Operator Role:** ${result.role.primary_role}`,
    `- **Risk Tier:** ${result.risk.risk_tier}`,
    `- **Confidence:** ${result.overall_confidence}`,
    `- **Legal Review Required:** ${result.requires_human_legal_review ? "YES" : "No"}`,
    `- **Open Conflicts:** ${result.conflicts.length}`,
    `- **Missing Facts:** ${result.missing_facts.length}`,
    `- **Gray Zones Flagged:** ${result.gray_zones_flagged.length}`,
    `- **Linked Evidence Records:** ${result.evidence_ids.length}`,
    "",
    "## Key Rationale",
    `- **Role:** ${result.role.rationale_summary}`,
    `- **Risk:** ${result.risk.rationale_summary}`,
    "",
    "## Priority Compliance Actions",
    ...result.recommended_tasks.map(
      (t) => `- **[${t.priority.toUpperCase()}]** ${t.title} (${t.article}) — Owner: ${t.owner_role}`
    ),
    "",
    "---",
    result.disclaimer,
  ];
  return lines.join("\n");
}

export function formatRegistryCsv(results: ClassificationResult[]): string {
  const headers = [
    "Result ID",
    "Deployment Name",
    "Model Family",
    "Organisation",
    "Primary Role",
    "Art. 25 Upgrade",
    "Risk Tier",
    "Confidence",
    "Legal Review Required",
    "Conflicts",
    "Missing Facts",
    "Gray Zones",
    "Evidence Count",
    "Applicable Articles",
    "Engine Version",
    "Rule Version",
    "Classified At",
  ];
  const rows = results.map((r) => [
    r.result_id,
    r.system_name,
    r.model_family,
    r.organisation_name,
    r.role.primary_role,
    r.role.role_upgrade_triggered ? "YES" : "NO",
    r.risk.risk_tier,
    r.overall_confidence,
    r.requires_human_legal_review ? "YES" : "NO",
    r.conflicts.length,
    r.missing_facts.length,
    r.gray_zones_flagged.length,
    r.evidence_ids.length,
    [...r.role.applicable_articles, ...r.risk.applicable_articles].join("; "),
    r.engine_version,
    r.rule_version,
    r.classified_at,
  ]);
  return [headers, ...rows]
    .map((line) => line.map((cell) => csvEscape(cell)).join(","))
    .join("\n");
}

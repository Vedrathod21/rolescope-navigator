/**
 * ROLESCOPE NAVIGATOR — Unit Tests
 * Ported directly from tests/test_engine.py
 */

import assert from "node:assert/strict";
import {
  AIActRole,
  RiskTier,
  RoleScopeEngine,
  formatDecisionLogMarkdown,
} from "../src/rolescope/index.js";

const engine = new RoleScopeEngine();

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test("test_classic_deployer_low_risk", () => {
  const result = engine.classify({
    system_name: "Customer Support Chatbot",
    organisation_name: "RetailCo EU",
    developed_by_org: false,
    uses_under_own_authority: true,
    interacts_directly_with_natural_persons: true,
    generates_or_manipulates_content: false,
  });
  assert.equal(result.role.primary_role, AIActRole.DEPLOYER);
  assert.equal(result.risk.risk_tier, RiskTier.LIMITED_RISK);
  assert.equal(result.risk.transparency_obligations_apply, true);
  assert.ok(result.decision_log.length > 0);
  assert.ok(result.role.applicable_articles.includes("Art. 3(4)"));
});

test("test_classic_provider_high_risk_employment", () => {
  const result = engine.classify({
    system_name: "HireRank AI",
    organisation_name: "HRTech GmbH",
    developed_by_org: true,
    places_on_market_under_own_name: true,
    used_for_recruitment_or_selection: true,
    performs_profiling_of_natural_persons: true,
  });
  assert.equal(result.role.primary_role, AIActRole.PROVIDER);
  assert.equal(result.risk.risk_tier, RiskTier.HIGH_RISK);
  assert.ok(
    result.risk.annex_iii_areas.includes(
      "4_employment_workers_management" as never
    )
  );
  assert.equal(result.risk.profiling_override, true);
});

test("test_art25_upgrade_rebrand", () => {
  const result = engine.classify({
    system_name: "Internal Credit Model (rebranded)",
    organisation_name: "BankEU",
    developed_by_org: false,
    uses_under_own_authority: true,
    puts_own_name_or_trademark_on_system: true,
    used_for_credit_scoring_or_creditworthiness: true,
    system_remains_or_becomes_high_risk_after_change: true,
  });
  assert.equal(result.role.primary_role, AIActRole.PROVIDER);
  assert.equal(result.role.role_upgrade_triggered, true);
  assert.ok(result.role.applicable_articles.some((a) => a.includes("25")));
  assert.equal(result.risk.risk_tier, RiskTier.HIGH_RISK);
});

test("test_art25_substantial_modification", () => {
  const result = engine.classify({
    system_name: "Fine-tuned Recruiter Model",
    organisation_name: "TalentAI Corp",
    developed_by_org: false,
    uses_under_own_authority: true,
    makes_substantial_modification: true,
    system_remains_or_becomes_high_risk_after_change: true,
    used_for_recruitment_or_selection: true,
  });
  assert.equal(result.role.primary_role, AIActRole.PROVIDER);
  assert.equal(result.role.role_upgrade_triggered, true);
  assert.ok(
    result.role.upgrade_reasons.some((r) =>
      r.toLowerCase().includes("substantial modification")
    )
  );
});

test("test_prohibited_social_scoring", () => {
  const result = engine.classify({
    system_name: "Citizen Score",
    organisation_name: "Public Authority X",
    developed_by_org: true,
    places_on_market_under_own_name: true,
    social_scoring: true,
  });
  assert.equal(result.risk.risk_tier, RiskTier.PROHIBITED);
  assert.equal(result.requires_human_legal_review, true);
});

test("test_importer_role", () => {
  const result = engine.classify({
    system_name: "US-Model-HR-Tool",
    organisation_name: "EU Reseller BV",
    org_established_in_eu: true,
    provider_established_outside_eu: true,
    makes_available_on_eu_market: true,
    places_on_market_under_own_name: false,
    developed_by_org: false,
    uses_under_own_authority: false,
  });
  assert.equal(result.role.primary_role, AIActRole.IMPORTER);
});

test("test_art63_derogation_narrow_task", () => {
  const result = engine.classify({
    system_name: "Form Completeness Checker",
    organisation_name: "EduTech",
    developed_by_org: true,
    places_on_market_under_own_name: true,
    used_for_evaluation_of_learning_outcomes: true,
    performs_narrow_procedural_task: true,
    poses_significant_risk_of_harm: false,
    performs_profiling_of_natural_persons: false,
  });
  assert.equal(result.risk.art_6_3_derogation_applied, true);
  assert.notEqual(result.risk.risk_tier, RiskTier.HIGH_RISK);
});

test("test_profiling_blocks_derogation", () => {
  const result = engine.classify({
    system_name: "Student Profiler",
    organisation_name: "EduTech",
    developed_by_org: true,
    places_on_market_under_own_name: true,
    used_for_evaluation_of_learning_outcomes: true,
    performs_narrow_procedural_task: true,
    poses_significant_risk_of_harm: false,
    performs_profiling_of_natural_persons: true,
  });
  assert.equal(result.risk.profiling_override, true);
  assert.equal(result.risk.risk_tier, RiskTier.HIGH_RISK);
});

test("test_minimal_risk_default", () => {
  const result = engine.classify({
    system_name: "Internal Spam Filter",
    organisation_name: "CorpCo",
    developed_by_org: true,
    puts_into_service_under_own_name: true,
    interacts_directly_with_natural_persons: false,
    generates_or_manipulates_content: false,
  });
  assert.equal(result.role.primary_role, AIActRole.PROVIDER);
  assert.equal(result.risk.risk_tier, RiskTier.MINIMAL_RISK);
});

test("test_decision_log_is_populated_and_serialisable", () => {
  const result = engine.classify({
    system_name: "Test System",
    organisation_name: "Test Org",
    uses_under_own_authority: true,
  });
  assert.ok(result.decision_log.length >= 3);
  const md = formatDecisionLogMarkdown(result);
  assert.ok(md.includes("ROLESCOPE NAVIGATOR"));
  assert.ok(md.includes("Decision Log"));
  const json = JSON.stringify(result);
  assert.ok(json.includes("result_id"));
  assert.ok(json.includes("decision_log"));
});

test("test_same_model_different_deployments", () => {
  const resA = engine.classify({
    system_name: "Foundation Model X",
    organisation_name: "AppBuilder Ltd",
    developed_by_org: false,
    uses_under_own_authority: true,
    interacts_directly_with_natural_persons: true,
  });
  const resB = engine.classify({
    system_name: "Foundation Model X (rebranded for credit)",
    organisation_name: "AppBuilder Ltd",
    developed_by_org: false,
    uses_under_own_authority: true,
    puts_own_name_or_trademark_on_system: true,
    used_for_credit_scoring_or_creditworthiness: true,
    system_remains_or_becomes_high_risk_after_change: true,
    performs_profiling_of_natural_persons: true,
  });
  assert.equal(resA.role.primary_role, AIActRole.DEPLOYER);
  assert.equal(resB.role.primary_role, AIActRole.PROVIDER);
  assert.equal(resA.risk.risk_tier, RiskTier.LIMITED_RISK);
  assert.equal(resB.risk.risk_tier, RiskTier.HIGH_RISK);
});

console.log(`\nAll ${passed} tests passed.`);

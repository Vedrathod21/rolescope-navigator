/**
 * ROLESCOPE NAVIGATOR — Unit Tests
 * Ported directly from tests/test_engine.py
 */

import assert from "node:assert/strict";
import {
  AIActRole,
  AuditLedger,
  LEGAL_PROVISIONS,
  RULE_VERSION,
  RiskTier,
  RoleScopeEngine,
  csvEscape,
  formatDecisionLogMarkdown,
  isSafeHttpUrl,
  sanitizePlainObject,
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

test("test_compare_same_model_rule_diff", () => {
  const cmp = engine.compare(
    {
      system_name: "SupportBot v3",
      model_family: "Foundation Model X",
      organisation_name: "ShopEU BV",
      developed_by_org: false,
      uses_under_own_authority: true,
      interacts_directly_with_natural_persons: true,
    },
    {
      system_name: "CreditSense",
      model_family: "Foundation Model X",
      organisation_name: "FinApp Ltd",
      developed_by_org: false,
      uses_under_own_authority: true,
      puts_own_name_or_trademark_on_system: true,
      used_for_credit_scoring_or_creditworthiness: true,
      system_remains_or_becomes_high_risk_after_change: true,
      performs_profiling_of_natural_persons: true,
    }
  );
  assert.equal(cmp.same_model_family, true);
  assert.equal(cmp.role_changed, true);
  assert.equal(cmp.risk_changed, true);
  assert.ok(cmp.added_articles_in_b.includes("Art. 25"));
  assert.ok(cmp.rule_diffs.some((d) => d.rule_id === "R-03"));
});

test("test_gray_zones_flagged_for_fine_tuning", () => {
  const result = engine.classify({
    system_name: "OpenModel-7B HR",
    organisation_name: "PeopleOps Inc",
    developed_by_org: false,
    uses_under_own_authority: true,
    makes_substantial_modification: true,
    system_remains_or_becomes_high_risk_after_change: true,
    used_for_worker_management_or_evaluation: true,
  });
  assert.ok(result.gray_zones_flagged.some((g) => g.code === "GZ-MOD"));
});

test("test_v2_rule_version_and_dependencies_present", () => {
  const result = engine.classify({
    system_name: "VersionCheck",
    organisation_name: "Cloud Dynasty",
    uses_under_own_authority: true,
  });
  assert.equal(result.engine_version, "2.0.0");
  assert.equal(result.rule_version, RULE_VERSION);
  assert.ok(result.decision_log.every((e) => e.rule_version === RULE_VERSION));
  assert.ok(result.decision_log.every((e) => Array.isArray(e.depends_on)));
  assert.ok(result.decision_log.every((e) => e.confidence_reason.length > 0));
});

test("test_v2_conflict_detection_personal_and_market", () => {
  const result = engine.classify({
    system_name: "ConflictedApp",
    organisation_name: "TestCo",
    personal_non_professional_use: true,
    places_on_market_under_own_name: true,
  });
  assert.ok(result.conflicts.some((c) => c.id === "C-01"));
  assert.equal(result.requires_human_legal_review, true);
  assert.equal(result.overall_confidence, "requires_legal_review");
});

test("test_v2_missing_unknown_facts_not_assumed_false", () => {
  const result = engine.classify({
    system_name: "PartialFactsBot",
    organisation_name: "TestCo",
    uses_under_own_authority: true,
    unknown_fields: ["makes_substantial_modification"],
  });
  assert.ok(
    result.missing_facts.some((m) => m.field === "makes_substantial_modification")
  );
  assert.equal(result.requires_human_legal_review, true);
});

test("test_v2_incomplete_annex_i_flagged", () => {
  const result = engine.classify({
    system_name: "MedDeviceHelper",
    organisation_name: "HealthCo",
    is_safety_component_of_product: true,
    product_under_annex_i_legislation: true,
    product_requires_third_party_conformity: false,
  });
  assert.ok(result.conflicts.some((c) => c.id === "C-03"));
});

test("test_v2_recommended_tasks_generated_for_high_risk", () => {
  const result = engine.classify({
    system_name: "CreditEngine",
    organisation_name: "FinEU",
    developed_by_org: true,
    places_on_market_under_own_name: true,
    used_for_credit_scoring_or_creditworthiness: true,
    performs_profiling_of_natural_persons: true,
  });
  assert.ok(result.recommended_tasks.length >= 2);
  assert.ok(result.recommended_tasks.some((t) => t.priority === "high"));
});

test("test_v2_audit_ledger_hash_chain_and_tamper_detection", () => {
  const ledger = new AuditLedger();
  ledger.append({
    action: "deployment.classified",
    entity_type: "classification",
    entity_id: "dep-1",
    summary: "First record",
    engine_version: "2.0.0",
    rule_version: RULE_VERSION,
  });
  ledger.append({
    action: "evidence.registered",
    entity_type: "evidence",
    entity_id: "ev-1",
    summary: "Second record",
    engine_version: "2.0.0",
    rule_version: RULE_VERSION,
  });
  assert.equal(ledger.verifyChain().valid, true);
  assert.equal(ledger.verifyChain().total_records, 2);

  // Simulate tampering with an internal record
  const internal = ledger as unknown as {
    records: Array<{ summary: string }>;
  };
  internal.records[0].summary = "TAMPERED";
  const afterTamper = ledger.verifyChain();
  assert.equal(afterTamper.valid, false);
  assert.equal(afterTamper.broken_at_seq, 1);
});

test("test_v2_validation_and_legal_catalog_integrity", () => {
  assert.equal(isSafeHttpUrl("https://eur-lex.europa.eu/eli/reg/2024/1689/oj"), true);
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpUrl("data:text/html,hi"), false);
  assert.equal(csvEscape("=SUM(A1:A2)"), `"'=SUM(A1:A2)"`);
  assert.ok(LEGAL_PROVISIONS.length >= 10);
  assert.ok(
    LEGAL_PROVISIONS.every((p) => p.source_url.startsWith("https://"))
  );
  const clean = sanitizePlainObject(
    JSON.parse('{"system_name":"Safe","__proto__":{"polluted":true}}')
  );
  assert.equal(clean.system_name, "Safe");
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

console.log(`\nAll ${passed} tests passed.`);

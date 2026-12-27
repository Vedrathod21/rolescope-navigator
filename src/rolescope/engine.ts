/**
 * ROLESCOPE NAVIGATOR — Core Classification Engine
 * Cloud Dynasty
 *
 * Implements deployment-level role classification (Art. 3 + Art. 25)
 * and risk classification (Art. 5, Art. 6, Annex I, Annex III, Art. 50)
 * with a full, auditable decision log.
 */

import crypto from "node:crypto";
import {
  AIActRole,
  AnnexIIIArea,
  type ClassificationResult,
  type ComparisonResult,
  type ComparisonRuleDiff,
  type ComplianceTaskTemplate,
  ConfidenceLevel,
  DEFAULT_DISCLAIMER,
  type DecisionLogEntry,
  type DeploymentContext,
  ENGINE_VERSION,
  type FactConflict,
  type FactState,
  type FactSummary,
  type GrayZoneFlag,
  type MissingFactItem,
  RULE_VERSION,
  type RiskClassification,
  RiskTier,
  type RoleClassification,
  createDeploymentContext,
} from "./models.js";

function pyBool(val: boolean): string {
  return val ? "True" : "False";
}

function uniqueStrings(items: string[]): string[] {
  return Array.from(new Set(items));
}

const RULE_DEPENDENCIES: Record<string, string[]> = {
  "R-01": [],
  "R-02": ["R-01"],
  "R-03": ["R-02"],
  "R-04": ["R-02", "R-03"],
  "R-05": ["R-02", "R-03", "R-04"],
  "R-06": ["R-02"],
  "R-07": ["R-02", "R-03", "R-04", "R-05", "R-06"],
  "R-08": ["R-07"],
  "R-G1": ["R-02"],
  "K-01": [],
  "K-02": ["K-01"],
  "K-03": ["K-01"],
  "K-04": ["K-03"],
  "K-05": ["K-03", "K-04"],
  "K-06": ["K-02", "K-03"],
  "K-07": ["K-02", "K-03", "K-06"],
};

export class RoleScopeEngine {
  public static readonly ENGINE_VERSION = ENGINE_VERSION;
  public static readonly RULE_VERSION = RULE_VERSION;

  public classify(input: Partial<DeploymentContext>): ClassificationResult {
    const ctx = createDeploymentContext(input);
    const log: DecisionLogEntry[] = [];
    const role = this.classifyRole(ctx, log);
    const risk = this.classifyRisk(ctx, log);

    const conflicts = this.detectConflicts(ctx, role, risk);
    const missingFacts = this.detectMissingFacts(ctx, role, risk);
    const grayZones = this.detectGrayZones(ctx, role, risk);
    const factSummary = this.buildFactSummary(ctx, log, missingFacts);

    let overall = this.aggregateConfidence(role.confidence, risk.confidence);
    if (
      conflicts.some((c) => c.severity === "high") ||
      missingFacts.some((m) => m.impact === "critical")
    ) {
      overall = ConfidenceLevel.REQUIRES_LEGAL_REVIEW;
    }

    const requiresReview =
      overall === ConfidenceLevel.LOW ||
      overall === ConfidenceLevel.REQUIRES_LEGAL_REVIEW ||
      role.role_upgrade_triggered ||
      risk.art_6_3_derogation_applied ||
      risk.profiling_override ||
      risk.risk_tier === RiskTier.PROHIBITED ||
      conflicts.length > 0;

    const recommendations = this.buildRecommendations(role, risk);
    const recommendedTasks = this.generateTasks(
      role,
      risk,
      conflicts,
      missingFacts
    );

    return {
      result_id: crypto.randomUUID(),
      deployment_id: ctx.deployment_id,
      system_name: ctx.system_name,
      model_family: ctx.model_family,
      organisation_name: ctx.organisation_name,
      classified_at: new Date().toISOString(),
      engine_version: RoleScopeEngine.ENGINE_VERSION,
      rule_version: RoleScopeEngine.RULE_VERSION,
      role,
      risk,
      decision_log: log,
      gray_zones_flagged: grayZones,
      conflicts,
      missing_facts: missingFacts,
      fact_summary: factSummary,
      recommended_tasks: recommendedTasks,
      evidence_ids: ctx.evidence_ids,
      overall_confidence: overall,
      recommendations,
      requires_human_legal_review: requiresReview,
      disclaimer: DEFAULT_DISCLAIMER,
    };
  }

  public compare(
    inputA: Partial<DeploymentContext>,
    inputB: Partial<DeploymentContext>
  ): ComparisonResult {
    const a = this.classify(inputA);
    const b = this.classify(inputB);

    const articlesA = new Set([
      ...a.role.applicable_articles,
      ...a.risk.applicable_articles,
    ]);
    const articlesB = new Set([
      ...b.role.applicable_articles,
      ...b.risk.applicable_articles,
    ]);

    const addedArticles = Array.from(articlesB).filter(
      (art) => !articlesA.has(art)
    );
    const removedArticles = Array.from(articlesA).filter(
      (art) => !articlesB.has(art)
    );
    const recSetA = new Set(a.recommendations);
    const newRecommendations = b.recommendations.filter(
      (rec) => !recSetA.has(rec)
    );

    const mapA = new Map(a.decision_log.map((e) => [e.rule_id, e]));
    const mapB = new Map(b.decision_log.map((e) => [e.rule_id, e]));
    const allRuleIds = uniqueStrings([
      ...a.decision_log.map((e) => e.rule_id),
      ...b.decision_log.map((e) => e.rule_id),
    ]);

    const ruleDiffs: ComparisonRuleDiff[] = allRuleIds.map((ruleId) => {
      const entryA = mapA.get(ruleId);
      const entryB = mapB.get(ruleId);
      if (entryA && !entryB) {
        return {
          rule_id: ruleId,
          legal_reference: entryA.legal_reference,
          status: "only_a",
          conclusion_a: entryA.conclusion,
          conclusion_b: null,
          observed_a: entryA.observed_fact,
          observed_b: null,
        };
      }
      if (!entryA && entryB) {
        return {
          rule_id: ruleId,
          legal_reference: entryB.legal_reference,
          status: "only_b",
          conclusion_a: null,
          conclusion_b: entryB.conclusion,
          observed_a: null,
          observed_b: entryB.observed_fact,
        };
      }
      const same =
        entryA!.conclusion === entryB!.conclusion &&
        entryA!.observed_fact === entryB!.observed_fact;
      return {
        rule_id: ruleId,
        legal_reference: entryB!.legal_reference,
        status: same ? "same" : "changed",
        conclusion_a: entryA!.conclusion,
        conclusion_b: entryB!.conclusion,
        observed_a: entryA!.observed_fact,
        observed_b: entryB!.observed_fact,
      };
    });

    const sameModelFamily =
      Boolean(a.model_family.trim()) &&
      a.model_family.trim().toLowerCase() ===
        b.model_family.trim().toLowerCase();

    return {
      deployment_a: a,
      deployment_b: b,
      same_model_family: sameModelFamily,
      role_changed: a.role.primary_role !== b.role.primary_role,
      risk_changed: a.risk.risk_tier !== b.risk.risk_tier,
      legal_review_changed:
        a.requires_human_legal_review !== b.requires_human_legal_review,
      added_articles_in_b: addedArticles,
      removed_articles_in_b: removedArticles,
      new_recommendations_in_b: newRecommendations,
      rule_diffs: ruleDiffs,
    };
  }

  // ------------------------------------------------------------------
  // ROLE CLASSIFICATION
  // ------------------------------------------------------------------

  private classifyRole(
    ctx: DeploymentContext,
    log: DecisionLogEntry[]
  ): RoleClassification {
    const articles: string[] = [];
    const secondary: AIActRole[] = [];
    let upgrade = false;
    let upgradeReasons: string[] = [];
    let confidence = ConfidenceLevel.HIGH;

    // 1. Personal non-professional use → not a deployer
    if (ctx.personal_non_professional_use) {
      this.logStep(
        log,
        "R-01",
        "Art. 3(4)",
        "Is the use personal and non-professional?",
        "Yes — personal non-professional activity",
        "Deployer definition does not apply. Role falls outside professional operator scope for this use.",
        ConfidenceLevel.HIGH
      );
      return {
        primary_role: AIActRole.UNKNOWN,
        secondary_roles: [],
        role_upgrade_triggered: false,
        upgrade_reasons: [],
        confidence: ConfidenceLevel.HIGH,
        rationale_summary:
          "Personal non-professional use excluded from deployer definition (Art. 3(4)).",
        applicable_articles: ["Art. 3(4)"],
      };
    }

    // 2. Provider test (Art. 3(3))
    const isProvider =
      (ctx.developed_by_org || ctx.commissioned_development) &&
      (ctx.places_on_market_under_own_name ||
        ctx.puts_into_service_under_own_name);

    let primary: AIActRole | null = null;
    if (isProvider) {
      this.logStep(
        log,
        "R-02",
        "Art. 3(3)",
        "Does the organisation develop (or have developed) the AI system and place it on the market or put it into service under its own name or trademark?",
        `developed_by_org=${pyBool(ctx.developed_by_org)}, commissioned=${pyBool(ctx.commissioned_development)}, places_on_market=${pyBool(ctx.places_on_market_under_own_name)}, puts_into_service=${pyBool(ctx.puts_into_service_under_own_name)}`,
        "Organisation meets the definition of Provider.",
        ConfidenceLevel.HIGH
      );
      articles.push("Art. 3(3)");
      primary = AIActRole.PROVIDER;
    } else {
      this.logStep(
        log,
        "R-02",
        "Art. 3(3)",
        "Does the organisation develop (or have developed) the AI system and place it on the market or put it into service under its own name or trademark?",
        `developed_by_org=${pyBool(ctx.developed_by_org)}, commissioned=${pyBool(ctx.commissioned_development)}, places_on_market=${pyBool(ctx.places_on_market_under_own_name)}, puts_into_service=${pyBool(ctx.puts_into_service_under_own_name)}`,
        "Organisation does not meet the primary Provider definition under Art. 3(3).",
        ConfidenceLevel.HIGH
      );
    }

    // 3. Article 25 role upgrade (deployer / distributor / etc. → provider)
    const art25Triggers: string[] = [];
    if (ctx.puts_own_name_or_trademark_on_system) {
      art25Triggers.push(
        "Puts own name or trademark on a high-risk AI system already on the market (Art. 25(1)(a))"
      );
    }
    if (
      ctx.makes_substantial_modification &&
      ctx.system_remains_or_becomes_high_risk_after_change
    ) {
      art25Triggers.push(
        "Makes a substantial modification to a high-risk system that remains high-risk (Art. 25(1)(b))"
      );
    }
    if (
      ctx.changes_intended_purpose &&
      ctx.system_remains_or_becomes_high_risk_after_change
    ) {
      art25Triggers.push(
        "Changes the intended purpose so that the system becomes (or remains) high-risk (Art. 25(1)(c))"
      );
    }

    if (art25Triggers.length > 0) {
      upgrade = true;
      upgradeReasons = art25Triggers;
      this.logStep(
        log,
        "R-03",
        "Art. 25",
        "Do any Article 25 conditions apply that reclassify the operator as Provider?",
        art25Triggers.join("; "),
        "Article 25 upgrade triggered. Organisation is treated as Provider of the high-risk system.",
        ConfidenceLevel.HIGH
      );
      articles.push("Art. 25");
      primary = AIActRole.PROVIDER;
      confidence = ConfidenceLevel.HIGH;
    }

    // 4. Importer (Art. 3(6))
    if (
      ctx.org_established_in_eu &&
      ctx.provider_established_outside_eu &&
      ctx.places_on_market_under_own_name === false &&
      ctx.makes_available_on_eu_market
    ) {
      this.logStep(
        log,
        "R-04",
        "Art. 3(6)",
        "Is the organisation an EU-established entity placing a third-country provider's system on the Union market?",
        `EU-established=${pyBool(ctx.org_established_in_eu)}, provider_outside_EU=${pyBool(ctx.provider_established_outside_eu)}, makes_available=${pyBool(ctx.makes_available_on_eu_market)}`,
        "Organisation meets the definition of Importer.",
        ConfidenceLevel.HIGH
      );
      articles.push("Art. 3(6)");
      if (primary === null) {
        primary = AIActRole.IMPORTER;
      } else {
        secondary.push(AIActRole.IMPORTER);
      }
    }

    // 5. Distributor (Art. 3(7))
    if (
      ctx.makes_available_on_eu_market &&
      !isProvider &&
      !(
        ctx.org_established_in_eu &&
        ctx.provider_established_outside_eu &&
        primary === AIActRole.IMPORTER
      ) &&
      ctx.is_reseller_or_marketplace
    ) {
      this.logStep(
        log,
        "R-05",
        "Art. 3(7)",
        "Does the organisation make the AI system available on the Union market without being provider or importer?",
        `makes_available=${pyBool(ctx.makes_available_on_eu_market)}, is_reseller=${pyBool(ctx.is_reseller_or_marketplace)}`,
        "Organisation meets the definition of Distributor.",
        ConfidenceLevel.MEDIUM
      );
      articles.push("Art. 3(7)");
      if (primary === null) {
        primary = AIActRole.DISTRIBUTOR;
      } else {
        secondary.push(AIActRole.DISTRIBUTOR);
      }
    }

    // 6. Authorised representative
    if (ctx.has_written_mandate_from_provider && ctx.org_established_in_eu) {
      this.logStep(
        log,
        "R-06",
        "Art. 3(5)",
        "Has the organisation received a written mandate from a provider to act as authorised representative?",
        `has_mandate=${pyBool(ctx.has_written_mandate_from_provider)}, EU-established=${pyBool(ctx.org_established_in_eu)}`,
        "Organisation may act as Authorised Representative.",
        ConfidenceLevel.HIGH
      );
      articles.push("Art. 3(5)");
      if (primary === null) {
        primary = AIActRole.AUTHORISED_REPRESENTATIVE;
      } else {
        secondary.push(AIActRole.AUTHORISED_REPRESENTATIVE);
      }
    }

    // 7. Default to Deployer if using under authority
    if (primary === null && ctx.uses_under_own_authority) {
      this.logStep(
        log,
        "R-07",
        "Art. 3(4)",
        "Is the organisation using the AI system under its own authority in a professional context?",
        `uses_under_own_authority=${pyBool(ctx.uses_under_own_authority)}`,
        "Organisation meets the definition of Deployer.",
        ConfidenceLevel.HIGH
      );
      articles.push("Art. 3(4)");
      primary = AIActRole.DEPLOYER;
    } else if (primary === null) {
      this.logStep(
        log,
        "R-08",
        "Art. 3",
        "Can a clear operator role be determined from the supplied facts?",
        "Insufficient positive signals for any defined role.",
        "Role remains unclassified. Additional facts required.",
        ConfidenceLevel.REQUIRES_LEGAL_REVIEW
      );
      primary = AIActRole.UNKNOWN;
      confidence = ConfidenceLevel.REQUIRES_LEGAL_REVIEW;
    }

    // Gray-zone warnings
    if (
      ctx.commissioned_development &&
      !ctx.places_on_market_under_own_name &&
      !ctx.puts_into_service_under_own_name
    ) {
      this.logStep(
        log,
        "R-G1",
        "Art. 3(3) gray zone",
        "Organisation commissioned development but does not place under own name — is it still provider?",
        "commissioned_development=True but no market/placement under own name",
        "Gray zone: 'has it developed' language exists, but placement under own name is the decisive element. Review recommended.",
        ConfidenceLevel.REQUIRES_LEGAL_REVIEW
      );
      confidence = ConfidenceLevel.REQUIRES_LEGAL_REVIEW;
    }

    const rationale = this.roleRationale(
      primary,
      upgrade,
      upgradeReasons,
      secondary
    );

    return {
      primary_role: primary ?? AIActRole.UNKNOWN,
      secondary_roles: secondary,
      role_upgrade_triggered: upgrade,
      upgrade_reasons: upgradeReasons,
      confidence,
      rationale_summary: rationale,
      applicable_articles: uniqueStrings(articles),
    };
  }

  private roleRationale(
    primary: AIActRole | null,
    upgrade: boolean,
    reasons: string[],
    secondary: AIActRole[]
  ): string {
    const parts: string[] = [];
    if (primary) {
      parts.push(`Primary role determined as ${primary}.`);
    }
    if (upgrade) {
      parts.push("Article 25 role upgrade applied: " + reasons.join("; "));
    }
    if (secondary.length > 0) {
      parts.push("Secondary roles also present: " + secondary.join(", "));
    }
    return parts.length > 0
      ? parts.join(" ")
      : "No definitive role determined from supplied facts.";
  }

  // ------------------------------------------------------------------
  // RISK CLASSIFICATION
  // ------------------------------------------------------------------

  private classifyRisk(
    ctx: DeploymentContext,
    log: DecisionLogEntry[]
  ): RiskClassification {
    const articles: string[] = [];
    const annexIII: AnnexIIIArea[] = [];
    let confidence = ConfidenceLevel.HIGH;

    // --- Art. 5 Prohibited practices ---
    const prohibitedHits: string[] = [];
    if (ctx.social_scoring) {
      prohibitedHits.push("Social scoring (Art. 5)");
    }
    if (ctx.subliminal_or_manipulative_techniques) {
      prohibitedHits.push(
        "Subliminal / manipulative techniques causing significant harm (Art. 5)"
      );
    }
    if (ctx.exploitation_of_vulnerabilities) {
      prohibitedHits.push("Exploitation of vulnerabilities (Art. 5)");
    }
    if (ctx.untargeted_facial_image_scraping) {
      prohibitedHits.push("Untargeted scraping of facial images (Art. 5)");
    }
    if (ctx.real_time_remote_biometric_id_public_spaces) {
      prohibitedHits.push(
        "Real-time remote biometric identification in publicly accessible spaces (Art. 5)"
      );
    }
    if (ctx.emotion_recognition_workplace_or_education) {
      prohibitedHits.push(
        "Emotion recognition in workplace or educational institutions (Art. 5)"
      );
    }

    if (prohibitedHits.length > 0) {
      this.logStep(
        log,
        "K-01",
        "Art. 5",
        "Does the system fall within any prohibited AI practice under Article 5?",
        prohibitedHits.join("; "),
        "System appears to fall within prohibited practices. Deployment is prohibited under the AI Act.",
        ConfidenceLevel.HIGH
      );
      return {
        risk_tier: RiskTier.PROHIBITED,
        annex_iii_areas: [],
        annex_i_route: false,
        art_6_3_derogation_applied: false,
        art_6_3_conditions_met: [],
        profiling_override: false,
        confidence: ConfidenceLevel.HIGH,
        rationale_summary:
          "One or more Article 5 prohibited practices indicated: " +
          prohibitedHits.join("; "),
        applicable_articles: ["Art. 5"],
        transparency_obligations_apply: false,
      };
    }

    this.logStep(
      log,
      "K-01",
      "Art. 5",
      "Does the system fall within any prohibited AI practice under Article 5?",
      "No prohibited-practice flags raised in the supplied context.",
      "No Article 5 prohibition identified from supplied facts.",
      ConfidenceLevel.HIGH
    );

    // --- Annex I route (product safety) ---
    const annexIRoute =
      ctx.is_safety_component_of_product &&
      ctx.product_under_annex_i_legislation &&
      ctx.product_requires_third_party_conformity;

    if (annexIRoute) {
      this.logStep(
        log,
        "K-02",
        "Art. 6(1) + Annex I",
        "Is the AI system a safety component of (or itself) a product covered by Annex I legislation that requires third-party conformity assessment?",
        `safety_component=${pyBool(ctx.is_safety_component_of_product)}, annex_i=${pyBool(ctx.product_under_annex_i_legislation)}, third_party=${pyBool(ctx.product_requires_third_party_conformity)}`,
        "Annex I high-risk route is triggered.",
        ConfidenceLevel.HIGH
      );
      articles.push("Art. 6(1)", "Annex I");
    } else {
      this.logStep(
        log,
        "K-02",
        "Art. 6(1) + Annex I",
        "Is the AI system a safety component of (or itself) a product covered by Annex I legislation that requires third-party conformity assessment?",
        `safety_component=${pyBool(ctx.is_safety_component_of_product)}, annex_i=${pyBool(ctx.product_under_annex_i_legislation)}, third_party=${pyBool(ctx.product_requires_third_party_conformity)}`,
        "Annex I high-risk route is not triggered by the supplied facts.",
        ConfidenceLevel.HIGH
      );
    }

    // --- Annex III route ---
    if (
      ctx.performs_remote_biometric_identification ||
      ctx.performs_biometric_categorisation ||
      ctx.performs_emotion_recognition
    ) {
      annexIII.push(AnnexIIIArea.BIOMETRICS);
    }
    if (ctx.used_as_safety_component_critical_infra) {
      annexIII.push(AnnexIIIArea.CRITICAL_INFRASTRUCTURE);
    }
    if (
      ctx.used_for_access_to_education ||
      ctx.used_for_evaluation_of_learning_outcomes
    ) {
      annexIII.push(AnnexIIIArea.EDUCATION);
    }
    if (
      ctx.used_for_recruitment_or_selection ||
      ctx.used_for_worker_management_or_evaluation
    ) {
      annexIII.push(AnnexIIIArea.EMPLOYMENT);
    }
    if (
      ctx.used_for_credit_scoring_or_creditworthiness ||
      ctx.used_for_insurance_pricing_life_health ||
      ctx.used_for_public_benefits_eligibility ||
      ctx.used_for_emergency_dispatch_or_triage
    ) {
      annexIII.push(AnnexIIIArea.ESSENTIAL_SERVICES);
    }
    if (ctx.used_in_law_enforcement) {
      annexIII.push(AnnexIIIArea.LAW_ENFORCEMENT);
    }
    if (ctx.used_in_migration_asylum_border) {
      annexIII.push(AnnexIIIArea.MIGRATION);
    }
    if (ctx.used_in_administration_of_justice) {
      annexIII.push(AnnexIIIArea.JUSTICE);
    }

    if (annexIII.length > 0) {
      this.logStep(
        log,
        "K-03",
        "Art. 6(2) + Annex III",
        "Does the intended purpose fall within any of the eight Annex III high-risk areas?",
        annexIII.join(", "),
        "Annex III high-risk route is triggered for the listed area(s).",
        ConfidenceLevel.HIGH
      );
      articles.push("Art. 6(2)", "Annex III");
    } else {
      this.logStep(
        log,
        "K-03",
        "Art. 6(2) + Annex III",
        "Does the intended purpose fall within any of the eight Annex III high-risk areas?",
        "No Annex III area signals present in the supplied context.",
        "Annex III high-risk route is not triggered by the supplied facts.",
        ConfidenceLevel.HIGH
      );
    }

    // --- Article 6(3) derogation ---
    let derogationApplied = false;
    const conditionsMet: string[] = [];
    let profilingOverride = false;

    if (annexIII.length > 0) {
      if (ctx.performs_profiling_of_natural_persons) {
        profilingOverride = true;
        this.logStep(
          log,
          "K-04",
          "Art. 6(3) — profiling override",
          "Does the system perform profiling of natural persons?",
          "performs_profiling_of_natural_persons=True",
          "Profiling override applies. System remains high-risk regardless of Art. 6(3) conditions.",
          ConfidenceLevel.HIGH
        );
        articles.push("Art. 6(3)");
      } else {
        if (ctx.performs_narrow_procedural_task) {
          conditionsMet.push("narrow procedural task (Art. 6(3)(a))");
        }
        if (ctx.improves_previously_completed_human_activity) {
          conditionsMet.push(
            "improves previously completed human activity (Art. 6(3)(b))"
          );
        }
        if (ctx.detects_decision_patterns_without_replacing) {
          conditionsMet.push(
            "detects decision patterns without replacing human assessment (Art. 6(3)(c))"
          );
        }
        if (ctx.performs_preparatory_task_only) {
          conditionsMet.push("preparatory task only (Art. 6(3)(d))");
        }

        const significantRisk = ctx.poses_significant_risk_of_harm;
        const formattedConditions = JSON.stringify(conditionsMet);

        if (
          conditionsMet.length > 0 &&
          (significantRisk === false || significantRisk === null)
        ) {
          if (significantRisk === false) {
            derogationApplied = true;
            this.logStep(
              log,
              "K-05",
              "Art. 6(3)",
              "Do any Art. 6(3) conditions apply and does the system pose no significant risk of harm?",
              `conditions=${formattedConditions}; poses_significant_risk=False`,
              "Art. 6(3) derogation appears available. System may fall outside high-risk if the assessment is documented and registered.",
              ConfidenceLevel.MEDIUM
            );
            confidence = ConfidenceLevel.MEDIUM;
          } else {
            this.logStep(
              log,
              "K-05",
              "Art. 6(3)",
              "Do any Art. 6(3) conditions apply and does the system pose no significant risk of harm?",
              `conditions=${formattedConditions}; poses_significant_risk=unknown`,
              "Possible Art. 6(3) conditions present, but significant-risk assessment is missing. Derogation cannot be confirmed without that assessment.",
              ConfidenceLevel.REQUIRES_LEGAL_REVIEW
            );
            confidence = ConfidenceLevel.REQUIRES_LEGAL_REVIEW;
          }
          articles.push("Art. 6(3)");
        } else if (conditionsMet.length > 0 && significantRisk === true) {
          this.logStep(
            log,
            "K-05",
            "Art. 6(3)",
            "Do any Art. 6(3) conditions apply and does the system pose no significant risk of harm?",
            `conditions=${formattedConditions}; poses_significant_risk=True`,
            "Art. 6(3) conditions may be present but significant risk of harm is indicated — derogation not available.",
            ConfidenceLevel.HIGH
          );
        } else {
          this.logStep(
            log,
            "K-05",
            "Art. 6(3)",
            "Do any Art. 6(3) conditions apply?",
            "No Art. 6(3) condition flags raised.",
            "No Art. 6(3) derogation indicated.",
            ConfidenceLevel.HIGH
          );
        }
      }
    }

    // --- Determine final risk tier ---
    let tier: RiskTier;
    let rationale: string;

    if (annexIRoute || (annexIII.length > 0 && !derogationApplied)) {
      tier = RiskTier.HIGH_RISK;
      rationale = "High-risk classification triggered via ";
      if (annexIRoute) {
        rationale += "Annex I product-safety route";
      }
      if (annexIRoute && annexIII.length > 0) {
        rationale += " and ";
      }
      if (annexIII.length > 0 && !derogationApplied) {
        rationale += `Annex III use-case route (${annexIII.join(", ")})`;
      }
      if (profilingOverride) {
        rationale += ". Profiling override prevents Art. 6(3) exit.";
      }
    } else if (annexIII.length > 0 && derogationApplied) {
      tier =
        ctx.interacts_directly_with_natural_persons ||
        ctx.generates_or_manipulates_content
          ? RiskTier.LIMITED_RISK
          : RiskTier.MINIMAL_RISK;
      rationale =
        `Annex III area present but Art. 6(3) derogation applied ` +
        `(conditions: ${conditionsMet.join(", ")}). ` +
        `System treated as non-high-risk subject to documented assessment and registration.`;
      confidence = ConfidenceLevel.MEDIUM;
    } else if (
      ctx.interacts_directly_with_natural_persons ||
      ctx.generates_or_manipulates_content
    ) {
      tier = RiskTier.LIMITED_RISK;
      this.logStep(
        log,
        "K-06",
        "Art. 50",
        "Does the system interact with natural persons or generate/manipulate content such that transparency obligations apply?",
        `interacts=${pyBool(ctx.interacts_directly_with_natural_persons)}, generates_content=${pyBool(ctx.generates_or_manipulates_content)}`,
        "Limited-risk (transparency) obligations under Article 50 apply.",
        ConfidenceLevel.HIGH
      );
      articles.push("Art. 50");
      rationale =
        "Limited-risk system subject to transparency obligations under Article 50.";
    } else {
      tier = RiskTier.MINIMAL_RISK;
      this.logStep(
        log,
        "K-07",
        "Default",
        "Does the system fall into any higher risk tier?",
        "No prohibited, high-risk or limited-risk triggers identified.",
        "System classified as minimal risk (no specific AI Act obligations beyond general law).",
        ConfidenceLevel.HIGH
      );
      rationale =
        "No higher-tier triggers identified. Minimal-risk default applies.";
    }

    const transparency =
      tier === RiskTier.LIMITED_RISK ||
      ctx.interacts_directly_with_natural_persons ||
      ctx.generates_or_manipulates_content;

    return {
      risk_tier: tier,
      annex_iii_areas: annexIII,
      annex_i_route: annexIRoute,
      art_6_3_derogation_applied: derogationApplied,
      art_6_3_conditions_met: conditionsMet,
      profiling_override: profilingOverride,
      confidence,
      rationale_summary: rationale,
      applicable_articles: uniqueStrings(articles),
      transparency_obligations_apply: transparency,
    };
  }

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------

  private logStep(
    log: DecisionLogEntry[],
    ruleId: string,
    legalRef: string,
    question: string,
    observed: string,
    conclusion: string,
    confidence: ConfidenceLevel,
    evidence: string[] = [],
    factState: FactState = "confirmed"
  ): void {
    const resolvedState: FactState =
      confidence === ConfidenceLevel.REQUIRES_LEGAL_REVIEW
        ? "uncertain"
        : factState;

    const confidenceReason =
      confidence === ConfidenceLevel.HIGH
        ? "Deterministic match on confirmed deployment inputs."
        : confidence === ConfidenceLevel.MEDIUM
        ? "Conditional outcome requiring documentation or contextual verification."
        : "Uncertain boundary, gray zone, or missing decisive fact — legal review required.";

    log.push({
      step_id: crypto.randomUUID().slice(0, 8),
      timestamp: new Date().toISOString(),
      rule_id: ruleId,
      rule_version: RoleScopeEngine.RULE_VERSION,
      legal_reference: legalRef,
      question,
      observed_fact: observed,
      conclusion,
      confidence,
      confidence_reason: confidenceReason,
      fact_state: resolvedState,
      depends_on: RULE_DEPENDENCIES[ruleId] ?? [],
      weight: 1.0,
      evidence,
    });
  }

  private aggregateConfidence(
    roleC: ConfidenceLevel,
    riskC: ConfidenceLevel
  ): ConfidenceLevel {
    const order = [
      ConfidenceLevel.HIGH,
      ConfidenceLevel.MEDIUM,
      ConfidenceLevel.LOW,
      ConfidenceLevel.REQUIRES_LEGAL_REVIEW,
    ];
    return order[Math.max(order.indexOf(roleC), order.indexOf(riskC))];
  }

  private buildRecommendations(
    role: RoleClassification,
    risk: RiskClassification
  ): string[] {
    const recs: string[] = [];

    if (role.primary_role === AIActRole.PROVIDER) {
      recs.push(
        "As Provider, prepare technical documentation, risk-management system, quality-management system, and (for high-risk) conformity assessment pathway (Art. 16)."
      );
    }
    if (role.primary_role === AIActRole.DEPLOYER) {
      recs.push(
        "As Deployer, ensure use according to instructions, assign competent human oversight, retain logs (min. 6 months for high-risk), and inform workers where required (Art. 26)."
      );
    }
    if (role.role_upgrade_triggered) {
      recs.push(
        "Article 25 upgrade detected — treat the organisation as Provider for the affected high-risk system and assume full provider obligations unless a contractual allocation is valid and documented."
      );
    }
    if (risk.risk_tier === RiskTier.PROHIBITED) {
      recs.push(
        "CRITICAL: System appears to fall under Article 5 prohibited practices. Do not place on the market or put into service in the Union."
      );
    }
    if (risk.risk_tier === RiskTier.HIGH_RISK) {
      recs.push(
        "High-risk classification: implement Art. 9–15 requirements, conformity assessment, CE marking, EU database registration, and post-market monitoring."
      );
    }
    if (risk.art_6_3_derogation_applied) {
      recs.push(
        "Art. 6(3) derogation relied upon: document the assessment that the system poses no significant risk of harm, register the system under Art. 49(2), and be prepared to produce the assessment to authorities."
      );
    }
    if (risk.profiling_override) {
      recs.push(
        "Profiling of natural persons detected — Art. 6(3) derogation is unavailable; high-risk status is mandatory."
      );
    }
    if (risk.transparency_obligations_apply) {
      recs.push(
        "Transparency obligations (Art. 50) apply: inform natural persons that they are interacting with an AI system or that content is AI-generated/manipulated, as applicable."
      );
    }
    if (
      role.confidence === ConfidenceLevel.REQUIRES_LEGAL_REVIEW ||
      risk.confidence === ConfidenceLevel.REQUIRES_LEGAL_REVIEW
    ) {
      recs.push(
        "One or more classification steps fall in a gray zone or lack decisive facts. Obtain formal legal review before relying on this classification for regulated activity."
      );
    }
    if (recs.length === 0) {
      recs.push(
        "No elevated obligations identified from the supplied facts. Re-run classification if the intended purpose, modifications, or supply-chain role changes."
      );
    }
    return recs;
  }

  private detectGrayZones(
    ctx: DeploymentContext,
    role: RoleClassification,
    risk: RiskClassification
  ): GrayZoneFlag[] {
    const flags: GrayZoneFlag[] = [];

    if (
      ctx.commissioned_development &&
      !ctx.places_on_market_under_own_name &&
      !ctx.puts_into_service_under_own_name
    ) {
      flags.push({
        code: "R-G1",
        title: "Commissioned development without own-name placement",
        article: "Art. 3(3)",
        guidance:
          "Having a system developed triggers Provider wording, yet market placement or putting into service under your own name/trademark is typically decisive. Document vendor contract allocation.",
      });
    }

    if (
      ctx.puts_own_name_or_trademark_on_system &&
      !ctx.developed_by_org &&
      !ctx.commissioned_development
    ) {
      flags.push({
        code: "GZ-REBRAND",
        title: "White-label / rebranding of a third-party model",
        article: "Art. 25(1)(a)",
        guidance:
          "Applying your brand to a high-risk AI system shifts full Provider obligations onto your organisation regardless of who trained the underlying model.",
      });
    }

    if (ctx.makes_substantial_modification) {
      flags.push({
        code: "GZ-MOD",
        title: "Substantial modification / fine-tuning boundary",
        article: "Art. 25(1)(b)",
        guidance:
          "Fine-tuning, retraining, or altering operating thresholds can constitute a substantial modification if it affects compliance or intended purpose. Preserve evaluation records comparing base vs modified behavior.",
      });
    }

    if (ctx.changes_intended_purpose) {
      flags.push({
        code: "GZ-PURPOSE",
        title: "Intended-purpose shift from upstream provider docs",
        article: "Art. 25(1)(c)",
        guidance:
          "Deploying a general-purpose or low-risk system for a high-risk purpose outside the provider's instructions triggers reclassification as Provider.",
      });
    }

    if (
      risk.annex_iii_areas.length > 0 &&
      !risk.profiling_override &&
      risk.art_6_3_conditions_met.length > 0 &&
      ctx.poses_significant_risk_of_harm === null
    ) {
      flags.push({
        code: "GZ-63",
        title: "Art. 6(3) derogation lacks significant-risk assessment",
        article: "Art. 6(3)",
        guidance:
          "Narrow task conditions appear met, but no determination on significant risk of harm was supplied. Until documented and registered under Art. 49(2), treat the system as high-risk.",
      });
    }

    if (
      role.primary_role === AIActRole.DEPLOYER &&
      ctx.uses_under_own_authority &&
      !ctx.developed_by_org &&
      !ctx.puts_own_name_or_trademark_on_system &&
      !ctx.makes_substantial_modification &&
      !ctx.changes_intended_purpose &&
      (ctx.interacts_directly_with_natural_persons ||
        ctx.generates_or_manipulates_content)
    ) {
      flags.push({
        code: "GZ-API",
        title: "Third-party API consumption boundary",
        article: "Art. 3(4) · Art. 50",
        guidance:
          "Remains Deployer while consuming an unmodified model under the provider's intended purpose. Re-classify immediately if rebranding, fine-tuning, or changing the use case.",
      });
    }

    return flags;
  }

  private detectConflicts(
    ctx: DeploymentContext,
    _role: RoleClassification,
    risk: RiskClassification
  ): FactConflict[] {
    const conflicts: FactConflict[] = [];

    if (
      ctx.personal_non_professional_use &&
      (ctx.places_on_market_under_own_name ||
        ctx.puts_into_service_under_own_name ||
        ctx.makes_available_on_eu_market)
    ) {
      conflicts.push({
        id: "C-01",
        severity: "high",
        title: "Personal use conflicts with commercial market placement",
        description:
          "personal_non_professional_use is marked True alongside market placement or putting into service under your own name.",
        fields: [
          "personal_non_professional_use",
          "places_on_market_under_own_name",
          "makes_available_on_eu_market",
        ],
        resolution_hint:
          "Verify whether the system is used strictly privately or supplied commercially. Commercial placement removes the Art. 3(4) personal exclusion.",
      });
    }

    if (
      ctx.developed_by_org &&
      ctx.provider_established_outside_eu &&
      ctx.org_established_in_eu &&
      ctx.places_on_market_under_own_name
    ) {
      conflicts.push({
        id: "C-02",
        severity: "medium",
        title: "In-house development conflicts with third-country provider flag",
        description:
          "The organisation is marked as EU-established and developing the system in-house while also indicating the upstream provider is outside the EU.",
        fields: [
          "developed_by_org",
          "org_established_in_eu",
          "provider_established_outside_eu",
        ],
        resolution_hint:
          "Clarify which legal entity places the system on the Union market to distinguish Provider vs. Importer obligations.",
      });
    }

    const annexICount = [
      ctx.is_safety_component_of_product,
      ctx.product_under_annex_i_legislation,
      ctx.product_requires_third_party_conformity,
    ].filter(Boolean).length;

    if (annexICount > 0 && annexICount < 3) {
      conflicts.push({
        id: "C-03",
        severity: "medium",
        title: "Incomplete Annex I product-safety facts",
        description: `Only ${annexICount} of 3 cumulative Annex I criteria are marked True. The Annex I high-risk route requires all three conditions.`,
        fields: [
          "is_safety_component_of_product",
          "product_under_annex_i_legislation",
          "product_requires_third_party_conformity",
        ],
        resolution_hint:
          "Confirm with product regulatory counsel whether the underlying product requires third-party conformity assessment under Annex I legislation.",
      });
    }

    if (
      (ctx.makes_substantial_modification || ctx.changes_intended_purpose) &&
      !ctx.system_remains_or_becomes_high_risk_after_change &&
      (risk.annex_iii_areas.length > 0 || risk.annex_i_route)
    ) {
      conflicts.push({
        id: "C-04",
        severity: "high",
        title: "High-risk signals active but post-change high-risk flag is False",
        description:
          "Substantial modification or purpose change is enabled alongside Annex I/III high-risk indicators, yet system_remains_or_becomes_high_risk_after_change is False.",
        fields: [
          "makes_substantial_modification",
          "changes_intended_purpose",
          "system_remains_or_becomes_high_risk_after_change",
        ],
        resolution_hint:
          "Re-verify Art. 25(1)(b)–(c). If the modified system falls inside Annex I/III, Provider obligations apply.",
      });
    }

    if (
      ctx.performs_profiling_of_natural_persons &&
      ctx.poses_significant_risk_of_harm === false &&
      risk.annex_iii_areas.length > 0
    ) {
      conflicts.push({
        id: "C-05",
        severity: "medium",
        title: "Profiling override blocks declared non-significant-risk exit",
        description:
          "poses_significant_risk_of_harm is False, but profiling of natural persons is enabled. Under Art. 6(3), profiling always keeps an Annex III system high-risk.",
        fields: [
          "performs_profiling_of_natural_persons",
          "poses_significant_risk_of_harm",
        ],
        resolution_hint:
          "Treat the system as High-Risk or verify technically that no profiling of natural persons occurs.",
      });
    }

    return conflicts;
  }

  private detectMissingFacts(
    ctx: DeploymentContext,
    role: RoleClassification,
    risk: RiskClassification
  ): MissingFactItem[] {
    const missing: MissingFactItem[] = [];

    if (!ctx.intended_purpose.trim()) {
      missing.push({
        field: "intended_purpose",
        label: "Intended purpose description",
        why_needed:
          "EU AI Act role and Annex III risk determinations depend critically on documented intended purpose.",
        article: "Art. 3(12) · Art. 6",
        impact: "recommended",
      });
    }

    if (!ctx.model_family.trim()) {
      missing.push({
        field: "model_family",
        label: "Underlying model / family identifier",
        why_needed:
          "Required to track when the same model receives different classifications across deployments.",
        article: "Governance traceability",
        impact: "recommended",
      });
    }

    if (
      risk.annex_iii_areas.length > 0 &&
      !risk.profiling_override &&
      risk.art_6_3_conditions_met.length > 0 &&
      ctx.poses_significant_risk_of_harm === null
    ) {
      missing.push({
        field: "poses_significant_risk_of_harm",
        label: "Significant risk of harm assessment",
        why_needed:
          "Cannot confirm an Art. 6(3) derogation without a documented determination on significant risk of harm.",
        article: "Art. 6(3)",
        impact: "critical",
      });
    }

    if (
      role.primary_role === AIActRole.UNKNOWN &&
      !ctx.personal_non_professional_use
    ) {
      missing.push({
        field: "supply_chain_role",
        label: "Operator supply-chain role confirmation",
        why_needed:
          "No definitive Provider, Deployer, Importer, Distributor, or Authorised Representative facts were confirmed.",
        article: "Art. 3(3)–(7)",
        impact: "critical",
      });
    }

    for (const field of ctx.unknown_fields) {
      if (!missing.some((m) => m.field === field)) {
        missing.push({
          field,
          label: field.replace(/_/g, " "),
          why_needed:
            "Explicitly marked as Unknown during assessment. Not assumed to be False.",
          article: "Fact integrity rule",
          impact: "critical",
        });
      }
    }

    return missing;
  }

  private buildFactSummary(
    ctx: DeploymentContext,
    log: DecisionLogEntry[],
    missingFacts: MissingFactItem[]
  ): FactSummary {
    const confirmedCount = log.filter((e) => e.fact_state === "confirmed").length;
    const uncertainCount = log.filter((e) => e.fact_state === "uncertain").length;
    const inferredCount = log.filter((e) => e.fact_state === "inferred").length;
    const assumedCount = log.filter((e) => e.fact_state === "assumed").length;

    return {
      confirmed_count: confirmedCount,
      missing_count: missingFacts.length,
      assumed_count: assumedCount,
      inferred_count: inferredCount,
      uncertain_count: uncertainCount,
    };
  }

  public generateTasks(
    role: RoleClassification,
    risk: RiskClassification,
    conflicts: FactConflict[],
    missingFacts: MissingFactItem[]
  ): ComplianceTaskTemplate[] {
    const tasks: ComplianceTaskTemplate[] = [];

    if (risk.risk_tier === RiskTier.PROHIBITED) {
      tasks.push({
        id: "T-PROH-1",
        title: "Halt deployment and escalate to General Counsel",
        article: "Art. 5",
        priority: "critical",
        owner_role: "Legal Counsel",
        description:
          "Article 5 prohibited practice indicated. Suspend rollout, document the cessation decision, and assess remediation or decommissioning.",
      });
    }

    if (role.role_upgrade_triggered) {
      tasks.push({
        id: "T-ART25-1",
        title: "Document Article 25 Provider-upgrade obligations",
        article: "Art. 25",
        priority: "critical",
        owner_role: "AI Governance Lead",
        description:
          "Review trademark, fine-tuning, or purpose-change scope and establish written contractual allocation with the upstream provider.",
      });
    }

    if (risk.risk_tier === RiskTier.HIGH_RISK) {
      tasks.push({
        id: "T-HR-1",
        title: "Establish risk management & technical documentation",
        article: "Art. 9 · Art. 11",
        priority: "high",
        owner_role: "Product & Engineering",
        description:
          "Prepare Annex IV technical documentation, data governance records, accuracy/robustness testing, and post-market monitoring plan.",
      });
      tasks.push({
        id: "T-HR-2",
        title: "Configure human oversight & 6-month minimum logging",
        article: "Art. 14 · Art. 26",
        priority: "high",
        owner_role: "Operations Owner",
        description:
          "Assign competent human oversight operators and ensure automated logs are retained for at least 6 months where required.",
      });
    }

    if (risk.art_6_3_derogation_applied) {
      tasks.push({
        id: "T-63-1",
        title: "Register Art. 6(3) non-high-risk assessment in EU database",
        article: "Art. 6(3) · Art. 49(2)",
        priority: "high",
        owner_role: "Regulatory Compliance",
        description:
          "Archive the written significant-risk evaluation and complete EU database registration before placing on the market.",
      });
    }

    if (risk.transparency_obligations_apply) {
      tasks.push({
        id: "T-50-1",
        title: "Implement AI interaction and synthetic content disclosures",
        article: "Art. 50",
        priority: "medium",
        owner_role: "Product & UX",
        description:
          "Verify users are clearly informed when interacting with an AI system or viewing AI-generated/manipulated content.",
      });
    }

    if (conflicts.length > 0) {
      tasks.push({
        id: "T-CONF-1",
        title: `Resolve ${conflicts.length} conflicting deployment fact(s)`,
        article: "Fact integrity",
        priority: "high",
        owner_role: "Assessment Owner",
        description:
          "Reconcile contradictory inputs flagged by the classification engine before relying on this record in an audit.",
      });
    }

    const criticalMissing = missingFacts.filter((m) => m.impact === "critical");
    if (criticalMissing.length > 0) {
      tasks.push({
        id: "T-MISS-1",
        title: `Supply ${criticalMissing.length} missing decisive fact(s)`,
        article: "Fact integrity",
        priority: "high",
        owner_role: "Assessment Owner",
        description:
          "Replace Unknown markers with confirmed facts and attach supporting evidence.",
      });
    }

    if (tasks.length === 0) {
      tasks.push({
        id: "T-MIN-1",
        title: "Schedule periodic re-classification review",
        article: "Governance",
        priority: "low",
        owner_role: "Product Owner",
        description:
          "Re-run classification whenever the intended purpose, upstream model, fine-tuning status, or supply-chain role changes.",
      });
    }

    return tasks;
  }
}

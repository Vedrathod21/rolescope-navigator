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
  ConfidenceLevel,
  DEFAULT_DISCLAIMER,
  type DecisionLogEntry,
  type DeploymentContext,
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

export class RoleScopeEngine {
  public static readonly ENGINE_VERSION = "1.0.0";

  public classify(input: Partial<DeploymentContext>): ClassificationResult {
    const ctx = createDeploymentContext(input);
    const log: DecisionLogEntry[] = [];
    const role = this.classifyRole(ctx, log);
    const risk = this.classifyRisk(ctx, log);

    const overall = this.aggregateConfidence(role.confidence, risk.confidence);
    const requiresReview =
      overall === ConfidenceLevel.LOW ||
      overall === ConfidenceLevel.REQUIRES_LEGAL_REVIEW ||
      role.role_upgrade_triggered ||
      risk.art_6_3_derogation_applied ||
      risk.profiling_override ||
      risk.risk_tier === RiskTier.PROHIBITED;

    const recommendations = this.buildRecommendations(role, risk);

    return {
      result_id: crypto.randomUUID(),
      deployment_id: ctx.deployment_id,
      system_name: ctx.system_name,
      organisation_name: ctx.organisation_name,
      classified_at: new Date().toISOString(),
      engine_version: RoleScopeEngine.ENGINE_VERSION,
      role,
      risk,
      decision_log: log,
      overall_confidence: overall,
      recommendations,
      requires_human_legal_review: requiresReview,
      disclaimer: DEFAULT_DISCLAIMER,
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
    evidence: string[] = []
  ): void {
    log.push({
      step_id: crypto.randomUUID().slice(0, 8),
      timestamp: new Date().toISOString(),
      rule_id: ruleId,
      legal_reference: legalRef,
      question,
      observed_fact: observed,
      conclusion,
      confidence,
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
}

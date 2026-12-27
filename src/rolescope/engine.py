"""
ROLESCOPE NAVIGATOR — Core Classification Engine
Cloud Dynasty

Implements deployment-level role classification (Art. 3 + Art. 25)
and risk classification (Art. 5, Art. 6, Annex I, Annex III, Art. 50)
with a full, auditable decision log.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import List, Optional
import uuid

from .models import (
    AIActRole,
    AnnexIIIArea,
    ClassificationResult,
    ConfidenceLevel,
    DecisionLogEntry,
    DeploymentContext,
    RiskClassification,
    RiskTier,
    RoleClassification,
)


class RoleScopeEngine:
    """
    Deployment-level EU AI Act Role + Risk Classification Engine.

    Design principles:
    - Same underlying model can receive different classifications
      across different deployments (the core problem statement).
    - Every conclusion is logged with legal reference, observed fact,
      and confidence so the decision can be defended.
    - Gray zones (API use, fine-tuning, substantial modification,
      purpose change) are explicitly surfaced for human review.
    """

    ENGINE_VERSION = "1.0.0"

    def classify(self, ctx: DeploymentContext) -> ClassificationResult:
        log: List[DecisionLogEntry] = []
        role = self._classify_role(ctx, log)
        risk = self._classify_risk(ctx, log)

        overall = self._aggregate_confidence(role.confidence, risk.confidence)
        requires_review = (
            overall in (ConfidenceLevel.LOW, ConfidenceLevel.REQUIRES_LEGAL_REVIEW)
            or role.role_upgrade_triggered
            or risk.art_6_3_derogation_applied
            or risk.profiling_override
            or risk.risk_tier == RiskTier.PROHIBITED
        )

        recommendations = self._build_recommendations(role, risk, ctx)

        return ClassificationResult(
            result_id=str(uuid.uuid4()),
            deployment_id=ctx.deployment_id,
            system_name=ctx.system_name,
            organisation_name=ctx.organisation_name,
            classified_at=datetime.now(timezone.utc).isoformat(),
            engine_version=self.ENGINE_VERSION,
            role=role,
            risk=risk,
            decision_log=log,
            overall_confidence=overall,
            recommendations=recommendations,
            requires_human_legal_review=requires_review,
        )

    # ------------------------------------------------------------------
    # ROLE CLASSIFICATION
    # ------------------------------------------------------------------

    def _classify_role(
        self, ctx: DeploymentContext, log: List[DecisionLogEntry]
    ) -> RoleClassification:
        articles: List[str] = []
        secondary: List[AIActRole] = []
        upgrade = False
        upgrade_reasons: List[str] = []
        confidence = ConfidenceLevel.HIGH

        # 1. Personal non-professional use → not a deployer
        if ctx.personal_non_professional_use:
            self._log(
                log,
                "R-01",
                "Art. 3(4)",
                "Is the use personal and non-professional?",
                "Yes — personal non-professional activity",
                "Deployer definition does not apply. Role falls outside professional operator scope for this use.",
                ConfidenceLevel.HIGH,
            )
            return RoleClassification(
                primary_role=AIActRole.UNKNOWN,
                confidence=ConfidenceLevel.HIGH,
                rationale_summary="Personal non-professional use excluded from deployer definition (Art. 3(4)).",
                applicable_articles=["Art. 3(4)"],
            )

        # 2. Provider test (Art. 3(3))
        is_provider = (
            (ctx.developed_by_org or ctx.commissioned_development)
            and (ctx.places_on_market_under_own_name or ctx.puts_into_service_under_own_name)
        )

        if is_provider:
            self._log(
                log,
                "R-02",
                "Art. 3(3)",
                "Does the organisation develop (or have developed) the AI system and place it on the market or put it into service under its own name or trademark?",
                f"developed_by_org={ctx.developed_by_org}, commissioned={ctx.commissioned_development}, "
                f"places_on_market={ctx.places_on_market_under_own_name}, puts_into_service={ctx.puts_into_service_under_own_name}",
                "Organisation meets the definition of Provider.",
                ConfidenceLevel.HIGH,
            )
            articles.append("Art. 3(3)")
            primary = AIActRole.PROVIDER
        else:
            self._log(
                log,
                "R-02",
                "Art. 3(3)",
                "Does the organisation develop (or have developed) the AI system and place it on the market or put it into service under its own name or trademark?",
                f"developed_by_org={ctx.developed_by_org}, commissioned={ctx.commissioned_development}, "
                f"places_on_market={ctx.places_on_market_under_own_name}, puts_into_service={ctx.puts_into_service_under_own_name}",
                "Organisation does not meet the primary Provider definition under Art. 3(3).",
                ConfidenceLevel.HIGH,
            )
            primary = None

        # 3. Article 25 role upgrade (deployer / distributor / etc. → provider)
        art25_triggers = []
        if ctx.puts_own_name_or_trademark_on_system:
            art25_triggers.append(
                "Puts own name or trademark on a high-risk AI system already on the market (Art. 25(1)(a))"
            )
        if ctx.makes_substantial_modification and ctx.system_remains_or_becomes_high_risk_after_change:
            art25_triggers.append(
                "Makes a substantial modification to a high-risk system that remains high-risk (Art. 25(1)(b))"
            )
        if ctx.changes_intended_purpose and ctx.system_remains_or_becomes_high_risk_after_change:
            art25_triggers.append(
                "Changes the intended purpose so that the system becomes (or remains) high-risk (Art. 25(1)(c))"
            )

        if art25_triggers:
            upgrade = True
            upgrade_reasons = art25_triggers
            self._log(
                log,
                "R-03",
                "Art. 25",
                "Do any Article 25 conditions apply that reclassify the operator as Provider?",
                "; ".join(art25_triggers),
                "Article 25 upgrade triggered. Organisation is treated as Provider of the high-risk system.",
                ConfidenceLevel.HIGH,
            )
            articles.append("Art. 25")
            primary = AIActRole.PROVIDER
            confidence = ConfidenceLevel.HIGH

        # 4. Importer (Art. 3(6))
        if (
            ctx.org_established_in_eu
            and ctx.provider_established_outside_eu
            and ctx.places_on_market_under_own_name is False
            and ctx.makes_available_on_eu_market
        ):
            # classic importer: places non-EU provider system on market
            self._log(
                log,
                "R-04",
                "Art. 3(6)",
                "Is the organisation an EU-established entity placing a third-country provider's system on the Union market?",
                f"EU-established={ctx.org_established_in_eu}, provider_outside_EU={ctx.provider_established_outside_eu}, "
                f"makes_available={ctx.makes_available_on_eu_market}",
                "Organisation meets the definition of Importer.",
                ConfidenceLevel.HIGH,
            )
            articles.append("Art. 3(6)")
            if primary is None:
                primary = AIActRole.IMPORTER
            else:
                secondary.append(AIActRole.IMPORTER)

        # 5. Distributor (Art. 3(7))
        if (
            ctx.makes_available_on_eu_market
            and not is_provider
            and not (ctx.org_established_in_eu and ctx.provider_established_outside_eu and primary == AIActRole.IMPORTER)
            and ctx.is_reseller_or_marketplace
        ):
            self._log(
                log,
                "R-05",
                "Art. 3(7)",
                "Does the organisation make the AI system available on the Union market without being provider or importer?",
                f"makes_available={ctx.makes_available_on_eu_market}, is_reseller={ctx.is_reseller_or_marketplace}",
                "Organisation meets the definition of Distributor.",
                ConfidenceLevel.MEDIUM,
            )
            articles.append("Art. 3(7)")
            if primary is None:
                primary = AIActRole.DISTRIBUTOR
            else:
                secondary.append(AIActRole.DISTRIBUTOR)

        # 6. Authorised representative
        if ctx.has_written_mandate_from_provider and ctx.org_established_in_eu:
            self._log(
                log,
                "R-06",
                "Art. 3(5)",
                "Has the organisation received a written mandate from a provider to act as authorised representative?",
                f"has_mandate={ctx.has_written_mandate_from_provider}, EU-established={ctx.org_established_in_eu}",
                "Organisation may act as Authorised Representative.",
                ConfidenceLevel.HIGH,
            )
            articles.append("Art. 3(5)")
            if primary is None:
                primary = AIActRole.AUTHORISED_REPRESENTATIVE
            else:
                secondary.append(AIActRole.AUTHORISED_REPRESENTATIVE)

        # 7. Default to Deployer if using under authority
        if primary is None and ctx.uses_under_own_authority:
            self._log(
                log,
                "R-07",
                "Art. 3(4)",
                "Is the organisation using the AI system under its own authority in a professional context?",
                f"uses_under_own_authority={ctx.uses_under_own_authority}",
                "Organisation meets the definition of Deployer.",
                ConfidenceLevel.HIGH,
            )
            articles.append("Art. 3(4)")
            primary = AIActRole.DEPLOYER
        elif primary is None:
            self._log(
                log,
                "R-08",
                "Art. 3",
                "Can a clear operator role be determined from the supplied facts?",
                "Insufficient positive signals for any defined role.",
                "Role remains unclassified. Additional facts required.",
                ConfidenceLevel.REQUIRES_LEGAL_REVIEW,
            )
            primary = AIActRole.UNKNOWN
            confidence = ConfidenceLevel.REQUIRES_LEGAL_REVIEW

        # Gray-zone warnings
        if ctx.commissioned_development and not ctx.places_on_market_under_own_name and not ctx.puts_into_service_under_own_name:
            self._log(
                log,
                "R-G1",
                "Art. 3(3) gray zone",
                "Organisation commissioned development but does not place under own name — is it still provider?",
                "commissioned_development=True but no market/placement under own name",
                "Gray zone: 'has it developed' language exists, but placement under own name is the decisive element. Review recommended.",
                ConfidenceLevel.REQUIRES_LEGAL_REVIEW,
            )
            confidence = ConfidenceLevel.REQUIRES_LEGAL_REVIEW

        rationale = self._role_rationale(primary, upgrade, upgrade_reasons, secondary)

        return RoleClassification(
            primary_role=primary or AIActRole.UNKNOWN,
            secondary_roles=secondary,
            role_upgrade_triggered=upgrade,
            upgrade_reasons=upgrade_reasons,
            confidence=confidence,
            rationale_summary=rationale,
            applicable_articles=list(dict.fromkeys(articles)),
        )

    def _role_rationale(
        self,
        primary: Optional[AIActRole],
        upgrade: bool,
        reasons: List[str],
        secondary: List[AIActRole],
    ) -> str:
        parts = []
        if primary:
            parts.append(f"Primary role determined as {primary.value}.")
        if upgrade:
            parts.append("Article 25 role upgrade applied: " + "; ".join(reasons))
        if secondary:
            parts.append(
                "Secondary roles also present: " + ", ".join(r.value for r in secondary)
            )
        return " ".join(parts) if parts else "No definitive role determined from supplied facts."

    # ------------------------------------------------------------------
    # RISK CLASSIFICATION
    # ------------------------------------------------------------------

    def _classify_risk(
        self, ctx: DeploymentContext, log: List[DecisionLogEntry]
    ) -> RiskClassification:
        articles: List[str] = []
        annex_iii: List[AnnexIIIArea] = []
        confidence = ConfidenceLevel.HIGH

        # --- Art. 5 Prohibited practices ---
        prohibited_hits = []
        if ctx.social_scoring:
            prohibited_hits.append("Social scoring (Art. 5)")
        if ctx.subliminal_or_manipulative_techniques:
            prohibited_hits.append("Subliminal / manipulative techniques causing significant harm (Art. 5)")
        if ctx.exploitation_of_vulnerabilities:
            prohibited_hits.append("Exploitation of vulnerabilities (Art. 5)")
        if ctx.untargeted_facial_image_scraping:
            prohibited_hits.append("Untargeted scraping of facial images (Art. 5)")
        if ctx.real_time_remote_biometric_id_public_spaces:
            prohibited_hits.append("Real-time remote biometric identification in publicly accessible spaces (Art. 5)")
        if ctx.emotion_recognition_workplace_or_education:
            prohibited_hits.append("Emotion recognition in workplace or educational institutions (Art. 5)")

        if prohibited_hits:
            self._log(
                log,
                "K-01",
                "Art. 5",
                "Does the system fall within any prohibited AI practice under Article 5?",
                "; ".join(prohibited_hits),
                "System appears to fall within prohibited practices. Deployment is prohibited under the AI Act.",
                ConfidenceLevel.HIGH,
            )
            return RiskClassification(
                risk_tier=RiskTier.PROHIBITED,
                confidence=ConfidenceLevel.HIGH,
                rationale_summary="One or more Article 5 prohibited practices indicated: " + "; ".join(prohibited_hits),
                applicable_articles=["Art. 5"],
            )

        self._log(
            log,
            "K-01",
            "Art. 5",
            "Does the system fall within any prohibited AI practice under Article 5?",
            "No prohibited-practice flags raised in the supplied context.",
            "No Article 5 prohibition identified from supplied facts.",
            ConfidenceLevel.HIGH,
        )

        # --- Annex I route (product safety) ---
        annex_i_route = (
            ctx.is_safety_component_of_product
            and ctx.product_under_annex_i_legislation
            and ctx.product_requires_third_party_conformity
        )
        if annex_i_route:
            self._log(
                log,
                "K-02",
                "Art. 6(1) + Annex I",
                "Is the AI system a safety component of (or itself) a product covered by Annex I legislation that requires third-party conformity assessment?",
                f"safety_component={ctx.is_safety_component_of_product}, annex_i={ctx.product_under_annex_i_legislation}, "
                f"third_party={ctx.product_requires_third_party_conformity}",
                "Annex I high-risk route is triggered.",
                ConfidenceLevel.HIGH,
            )
            articles.append("Art. 6(1)")
            articles.append("Annex I")
        else:
            self._log(
                log,
                "K-02",
                "Art. 6(1) + Annex I",
                "Is the AI system a safety component of (or itself) a product covered by Annex I legislation that requires third-party conformity assessment?",
                f"safety_component={ctx.is_safety_component_of_product}, annex_i={ctx.product_under_annex_i_legislation}, "
                f"third_party={ctx.product_requires_third_party_conformity}",
                "Annex I high-risk route is not triggered by the supplied facts.",
                ConfidenceLevel.HIGH,
            )

        # --- Annex III route ---
        if ctx.performs_remote_biometric_identification or ctx.performs_biometric_categorisation or ctx.performs_emotion_recognition:
            annex_iii.append(AnnexIIIArea.BIOMETRICS)
        if ctx.used_as_safety_component_critical_infra:
            annex_iii.append(AnnexIIIArea.CRITICAL_INFRASTRUCTURE)
        if ctx.used_for_access_to_education or ctx.used_for_evaluation_of_learning_outcomes:
            annex_iii.append(AnnexIIIArea.EDUCATION)
        if ctx.used_for_recruitment_or_selection or ctx.used_for_worker_management_or_evaluation:
            annex_iii.append(AnnexIIIArea.EMPLOYMENT)
        if (
            ctx.used_for_credit_scoring_or_creditworthiness
            or ctx.used_for_insurance_pricing_life_health
            or ctx.used_for_public_benefits_eligibility
            or ctx.used_for_emergency_dispatch_or_triage
        ):
            annex_iii.append(AnnexIIIArea.ESSENTIAL_SERVICES)
        if ctx.used_in_law_enforcement:
            annex_iii.append(AnnexIIIArea.LAW_ENFORCEMENT)
        if ctx.used_in_migration_asylum_border:
            annex_iii.append(AnnexIIIArea.MIGRATION)
        if ctx.used_in_administration_of_justice:
            annex_iii.append(AnnexIIIArea.JUSTICE)

        if annex_iii:
            self._log(
                log,
                "K-03",
                "Art. 6(2) + Annex III",
                "Does the intended purpose fall within any of the eight Annex III high-risk areas?",
                ", ".join(a.value for a in annex_iii),
                "Annex III high-risk route is triggered for the listed area(s).",
                ConfidenceLevel.HIGH,
            )
            articles.append("Art. 6(2)")
            articles.append("Annex III")
        else:
            self._log(
                log,
                "K-03",
                "Art. 6(2) + Annex III",
                "Does the intended purpose fall within any of the eight Annex III high-risk areas?",
                "No Annex III area signals present in the supplied context.",
                "Annex III high-risk route is not triggered by the supplied facts.",
                ConfidenceLevel.HIGH,
            )

        # --- Article 6(3) derogation ---
        derogation_applied = False
        conditions_met: List[str] = []
        profiling_override = False

        if annex_iii:
            if ctx.performs_profiling_of_natural_persons:
                profiling_override = True
                self._log(
                    log,
                    "K-04",
                    "Art. 6(3) — profiling override",
                    "Does the system perform profiling of natural persons?",
                    "performs_profiling_of_natural_persons=True",
                    "Profiling override applies. System remains high-risk regardless of Art. 6(3) conditions.",
                    ConfidenceLevel.HIGH,
                )
                articles.append("Art. 6(3)")
            else:
                if ctx.performs_narrow_procedural_task:
                    conditions_met.append("narrow procedural task (Art. 6(3)(a))")
                if ctx.improves_previously_completed_human_activity:
                    conditions_met.append("improves previously completed human activity (Art. 6(3)(b))")
                if ctx.detects_decision_patterns_without_replacing:
                    conditions_met.append("detects decision patterns without replacing human assessment (Art. 6(3)(c))")
                if ctx.performs_preparatory_task_only:
                    conditions_met.append("preparatory task only (Art. 6(3)(d))")

                significant_risk = ctx.poses_significant_risk_of_harm
                if conditions_met and (significant_risk is False or significant_risk is None):
                    # If significant risk is explicitly False, or unknown but conditions met, we note potential derogation
                    if significant_risk is False:
                        derogation_applied = True
                        self._log(
                            log,
                            "K-05",
                            "Art. 6(3)",
                            "Do any Art. 6(3) conditions apply and does the system pose no significant risk of harm?",
                            f"conditions={conditions_met}; poses_significant_risk={significant_risk}",
                            "Art. 6(3) derogation appears available. System may fall outside high-risk if the assessment is documented and registered.",
                            ConfidenceLevel.MEDIUM,
                        )
                        confidence = ConfidenceLevel.MEDIUM
                    else:
                        self._log(
                            log,
                            "K-05",
                            "Art. 6(3)",
                            "Do any Art. 6(3) conditions apply and does the system pose no significant risk of harm?",
                            f"conditions={conditions_met}; poses_significant_risk=unknown",
                            "Possible Art. 6(3) conditions present, but significant-risk assessment is missing. Derogation cannot be confirmed without that assessment.",
                            ConfidenceLevel.REQUIRES_LEGAL_REVIEW,
                        )
                        confidence = ConfidenceLevel.REQUIRES_LEGAL_REVIEW
                    articles.append("Art. 6(3)")
                elif conditions_met and significant_risk is True:
                    self._log(
                        log,
                        "K-05",
                        "Art. 6(3)",
                        "Do any Art. 6(3) conditions apply and does the system pose no significant risk of harm?",
                        f"conditions={conditions_met}; poses_significant_risk=True",
                        "Art. 6(3) conditions may be present but significant risk of harm is indicated — derogation not available.",
                        ConfidenceLevel.HIGH,
                    )
                else:
                    self._log(
                        log,
                        "K-05",
                        "Art. 6(3)",
                        "Do any Art. 6(3) conditions apply?",
                        "No Art. 6(3) condition flags raised.",
                        "No Art. 6(3) derogation indicated.",
                        ConfidenceLevel.HIGH,
                    )

        # --- Determine final risk tier ---
        if annex_i_route or (annex_iii and not derogation_applied):
            tier = RiskTier.HIGH_RISK
            rationale = "High-risk classification triggered via "
            if annex_i_route:
                rationale += "Annex I product-safety route"
            if annex_i_route and annex_iii:
                rationale += " and "
            if annex_iii and not derogation_applied:
                rationale += "Annex III use-case route (" + ", ".join(a.value for a in annex_iii) + ")"
            if profiling_override:
                rationale += ". Profiling override prevents Art. 6(3) exit."
        elif annex_iii and derogation_applied:
            tier = RiskTier.LIMITED_RISK if (
                ctx.interacts_directly_with_natural_persons or ctx.generates_or_manipulates_content
            ) else RiskTier.MINIMAL_RISK
            rationale = (
                "Annex III area present but Art. 6(3) derogation applied "
                f"(conditions: {', '.join(conditions_met)}). "
                "System treated as non-high-risk subject to documented assessment and registration."
            )
            confidence = ConfidenceLevel.MEDIUM
        elif ctx.interacts_directly_with_natural_persons or ctx.generates_or_manipulates_content:
            tier = RiskTier.LIMITED_RISK
            self._log(
                log,
                "K-06",
                "Art. 50",
                "Does the system interact with natural persons or generate/manipulate content such that transparency obligations apply?",
                f"interacts={ctx.interacts_directly_with_natural_persons}, generates_content={ctx.generates_or_manipulates_content}",
                "Limited-risk (transparency) obligations under Article 50 apply.",
                ConfidenceLevel.HIGH,
            )
            articles.append("Art. 50")
            rationale = "Limited-risk system subject to transparency obligations under Article 50."
        else:
            tier = RiskTier.MINIMAL_RISK
            self._log(
                log,
                "K-07",
                "Default",
                "Does the system fall into any higher risk tier?",
                "No prohibited, high-risk or limited-risk triggers identified.",
                "System classified as minimal risk (no specific AI Act obligations beyond general law).",
                ConfidenceLevel.HIGH,
            )
            rationale = "No higher-tier triggers identified. Minimal-risk default applies."

        transparency = tier == RiskTier.LIMITED_RISK or (
            ctx.interacts_directly_with_natural_persons or ctx.generates_or_manipulates_content
        )

        return RiskClassification(
            risk_tier=tier,
            annex_iii_areas=annex_iii,
            annex_i_route=annex_i_route,
            art_6_3_derogation_applied=derogation_applied,
            art_6_3_conditions_met=conditions_met,
            profiling_override=profiling_override,
            confidence=confidence,
            rationale_summary=rationale,
            applicable_articles=list(dict.fromkeys(articles)),
            transparency_obligations_apply=transparency,
        )

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _log(
        self,
        log: List[DecisionLogEntry],
        rule_id: str,
        legal_ref: str,
        question: str,
        observed: str,
        conclusion: str,
        confidence: ConfidenceLevel,
        evidence: Optional[List[str]] = None,
    ) -> None:
        log.append(
            DecisionLogEntry(
                step_id=str(uuid.uuid4())[:8],
                timestamp=datetime.now(timezone.utc).isoformat(),
                rule_id=rule_id,
                legal_reference=legal_ref,
                question=question,
                observed_fact=observed,
                conclusion=conclusion,
                confidence=confidence,
                evidence=evidence or [],
            )
        )

    def _aggregate_confidence(
        self, role_c: ConfidenceLevel, risk_c: ConfidenceLevel
    ) -> ConfidenceLevel:
        order = [
            ConfidenceLevel.HIGH,
            ConfidenceLevel.MEDIUM,
            ConfidenceLevel.LOW,
            ConfidenceLevel.REQUIRES_LEGAL_REVIEW,
        ]
        return order[max(order.index(role_c), order.index(risk_c))]

    def _build_recommendations(
        self,
        role: RoleClassification,
        risk: RiskClassification,
        ctx: DeploymentContext,
    ) -> List[str]:
        recs: List[str] = []

        if role.primary_role == AIActRole.PROVIDER:
            recs.append(
                "As Provider, prepare technical documentation, risk-management system, "
                "quality-management system, and (for high-risk) conformity assessment pathway (Art. 16)."
            )
        if role.primary_role == AIActRole.DEPLOYER:
            recs.append(
                "As Deployer, ensure use according to instructions, assign competent human oversight, "
                "retain logs (min. 6 months for high-risk), and inform workers where required (Art. 26)."
            )
        if role.role_upgrade_triggered:
            recs.append(
                "Article 25 upgrade detected — treat the organisation as Provider for the affected high-risk system "
                "and assume full provider obligations unless a contractual allocation is valid and documented."
            )
        if risk.risk_tier == RiskTier.PROHIBITED:
            recs.append(
                "CRITICAL: System appears to fall under Article 5 prohibited practices. "
                "Do not place on the market or put into service in the Union."
            )
        if risk.risk_tier == RiskTier.HIGH_RISK:
            recs.append(
                "High-risk classification: implement Art. 9–15 requirements, conformity assessment, "
                "CE marking, EU database registration, and post-market monitoring."
            )
        if risk.art_6_3_derogation_applied:
            recs.append(
                "Art. 6(3) derogation relied upon: document the assessment that the system poses no significant "
                "risk of harm, register the system under Art. 49(2), and be prepared to produce the assessment to authorities."
            )
        if risk.profiling_override:
            recs.append(
                "Profiling of natural persons detected — Art. 6(3) derogation is unavailable; high-risk status is mandatory."
            )
        if risk.transparency_obligations_apply:
            recs.append(
                "Transparency obligations (Art. 50) apply: inform natural persons that they are interacting with an AI system "
                "or that content is AI-generated/manipulated, as applicable."
            )
        if role.confidence == ConfidenceLevel.REQUIRES_LEGAL_REVIEW or risk.confidence == ConfidenceLevel.REQUIRES_LEGAL_REVIEW:
            recs.append(
                "One or more classification steps fall in a gray zone or lack decisive facts. "
                "Obtain formal legal review before relying on this classification for regulated activity."
            )
        if not recs:
            recs.append(
                "No elevated obligations identified from the supplied facts. "
                "Re-run classification if the intended purpose, modifications, or supply-chain role changes."
            )
        return recs

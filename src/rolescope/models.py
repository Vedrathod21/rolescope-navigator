"""
ROLESCOPE NAVIGATOR — Data Models
Cloud Dynasty | Eternal · Celestial · Sovereign · Intelligent
"""

from __future__ import annotations

from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional
import uuid
import json


class AIActRole(str, Enum):
    PROVIDER = "provider"
    DEPLOYER = "deployer"
    IMPORTER = "importer"
    DISTRIBUTOR = "distributor"
    AUTHORISED_REPRESENTATIVE = "authorised_representative"
    PRODUCT_MANUFACTURER = "product_manufacturer"
    UNKNOWN = "unknown"
    MULTIPLE = "multiple"  # organisation holds more than one role


class RiskTier(str, Enum):
    PROHIBITED = "prohibited"          # Art. 5
    HIGH_RISK = "high_risk"            # Art. 6 + Annex I / Annex III
    LIMITED_RISK = "limited_risk"      # Art. 50 transparency
    MINIMAL_RISK = "minimal_risk"      # default / no specific obligations
    UNCLASSIFIED = "unclassified"


class ConfidenceLevel(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    REQUIRES_LEGAL_REVIEW = "requires_legal_review"


class AnnexIIIArea(str, Enum):
    BIOMETRICS = "1_biometrics"
    CRITICAL_INFRASTRUCTURE = "2_critical_infrastructure"
    EDUCATION = "3_education_vocational_training"
    EMPLOYMENT = "4_employment_workers_management"
    ESSENTIAL_SERVICES = "5_essential_private_public_services"
    LAW_ENFORCEMENT = "6_law_enforcement"
    MIGRATION = "7_migration_asylum_border"
    JUSTICE = "8_administration_justice_democratic"
    NONE = "none"


@dataclass
class DeploymentContext:
    """
    Input context for a single deployment classification.
    Designed so the same model can receive different classifications
    across different deployments (the core problem ROLESCOPE solves).
    """
    # Identity
    deployment_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    system_name: str = ""
    organisation_name: str = ""
    assessment_date: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

    # Development & Market placement
    developed_by_org: bool = False
    commissioned_development: bool = False          # "has it developed"
    places_on_market_under_own_name: bool = False
    puts_into_service_under_own_name: bool = False
    uses_under_own_authority: bool = True
    personal_non_professional_use: bool = False

    # Supply chain
    org_established_in_eu: bool = True
    provider_established_outside_eu: bool = False
    makes_available_on_eu_market: bool = False
    is_reseller_or_marketplace: bool = False
    has_written_mandate_from_provider: bool = False

    # Article 25 triggers (role upgrade to provider)
    puts_own_name_or_trademark_on_system: bool = False
    makes_substantial_modification: bool = False
    changes_intended_purpose: bool = False
    system_remains_or_becomes_high_risk_after_change: bool = False

    # Intended purpose & use context (for risk)
    intended_purpose: str = ""
    use_sector: str = ""                            # free text + mapped later
    interacts_directly_with_natural_persons: bool = False
    generates_or_manipulates_content: bool = False
    performs_emotion_recognition: bool = False
    performs_biometric_categorisation: bool = False
    performs_remote_biometric_identification: bool = False
    is_safety_component_of_product: bool = False
    product_requires_third_party_conformity: bool = False
    product_under_annex_i_legislation: bool = False

    # Annex III specific signals
    used_for_recruitment_or_selection: bool = False
    used_for_worker_management_or_evaluation: bool = False
    used_for_credit_scoring_or_creditworthiness: bool = False
    used_for_insurance_pricing_life_health: bool = False
    used_for_access_to_education: bool = False
    used_for_evaluation_of_learning_outcomes: bool = False
    used_for_public_benefits_eligibility: bool = False
    used_for_emergency_dispatch_or_triage: bool = False
    used_in_law_enforcement: bool = False
    used_in_migration_asylum_border: bool = False
    used_in_administration_of_justice: bool = False
    used_as_safety_component_critical_infra: bool = False

    # Article 6(3) derogation signals
    performs_narrow_procedural_task: bool = False
    improves_previously_completed_human_activity: bool = False
    detects_decision_patterns_without_replacing: bool = False
    performs_preparatory_task_only: bool = False
    performs_profiling_of_natural_persons: bool = False
    poses_significant_risk_of_harm: Optional[bool] = None  # None = unknown

    # Prohibited practice signals (Art. 5) — high-level flags
    social_scoring: bool = False
    subliminal_or_manipulative_techniques: bool = False
    exploitation_of_vulnerabilities: bool = False
    untargeted_facial_image_scraping: bool = False
    real_time_remote_biometric_id_public_spaces: bool = False
    emotion_recognition_workplace_or_education: bool = False

    # Free-form notes for the decision log
    notes: str = ""
    assessor: str = ""

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class DecisionLogEntry:
    """Single auditable step in the classification reasoning chain."""
    step_id: str
    timestamp: str
    rule_id: str
    legal_reference: str
    question: str
    observed_fact: str
    conclusion: str
    confidence: ConfidenceLevel
    weight: float = 1.0          # contribution to final decision
    evidence: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        d = asdict(self)
        d["confidence"] = self.confidence.value
        return d


@dataclass
class RoleClassification:
    primary_role: AIActRole
    secondary_roles: List[AIActRole] = field(default_factory=list)
    role_upgrade_triggered: bool = False
    upgrade_reasons: List[str] = field(default_factory=list)
    confidence: ConfidenceLevel = ConfidenceLevel.MEDIUM
    rationale_summary: str = ""
    applicable_articles: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "primary_role": self.primary_role.value,
            "secondary_roles": [r.value for r in self.secondary_roles],
            "role_upgrade_triggered": self.role_upgrade_triggered,
            "upgrade_reasons": self.upgrade_reasons,
            "confidence": self.confidence.value,
            "rationale_summary": self.rationale_summary,
            "applicable_articles": self.applicable_articles,
        }


@dataclass
class RiskClassification:
    risk_tier: RiskTier
    annex_iii_areas: List[AnnexIIIArea] = field(default_factory=list)
    annex_i_route: bool = False
    art_6_3_derogation_applied: bool = False
    art_6_3_conditions_met: List[str] = field(default_factory=list)
    profiling_override: bool = False
    confidence: ConfidenceLevel = ConfidenceLevel.MEDIUM
    rationale_summary: str = ""
    applicable_articles: List[str] = field(default_factory=list)
    transparency_obligations_apply: bool = False

    def to_dict(self) -> Dict[str, Any]:
        return {
            "risk_tier": self.risk_tier.value,
            "annex_iii_areas": [a.value for a in self.annex_iii_areas],
            "annex_i_route": self.annex_i_route,
            "art_6_3_derogation_applied": self.art_6_3_derogation_applied,
            "art_6_3_conditions_met": self.art_6_3_conditions_met,
            "profiling_override": self.profiling_override,
            "confidence": self.confidence.value,
            "rationale_summary": self.rationale_summary,
            "applicable_articles": self.applicable_articles,
            "transparency_obligations_apply": self.transparency_obligations_apply,
        }


@dataclass
class ClassificationResult:
    """Complete, defendable classification output for one deployment."""
    result_id: str = field(default_factory=lambda: str(uuid.uuid4()))
    deployment_id: str = ""
    system_name: str = ""
    organisation_name: str = ""
    classified_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    engine_version: str = "1.0.0"

    role: RoleClassification = field(default_factory=lambda: RoleClassification(AIActRole.UNKNOWN))
    risk: RiskClassification = field(default_factory=lambda: RiskClassification(RiskTier.UNCLASSIFIED))

    decision_log: List[DecisionLogEntry] = field(default_factory=list)
    overall_confidence: ConfidenceLevel = ConfidenceLevel.MEDIUM
    recommendations: List[str] = field(default_factory=list)
    requires_human_legal_review: bool = False
    disclaimer: str = (
        "This classification is an automated decision-support output based on the "
        "facts supplied in the DeploymentContext and the text of Regulation (EU) 2024/1689 "
        "(AI Act) as publicly available. It does not constitute legal advice. "
        "Final role and risk determinations for regulated activity must be confirmed "
        "by qualified legal counsel familiar with the specific deployment facts and "
        "any applicable national implementing measures."
    )

    def to_dict(self) -> Dict[str, Any]:
        return {
            "result_id": self.result_id,
            "deployment_id": self.deployment_id,
            "system_name": self.system_name,
            "organisation_name": self.organisation_name,
            "classified_at": self.classified_at,
            "engine_version": self.engine_version,
            "role": self.role.to_dict(),
            "risk": self.risk.to_dict(),
            "decision_log": [e.to_dict() for e in self.decision_log],
            "overall_confidence": self.overall_confidence.value,
            "recommendations": self.recommendations,
            "requires_human_legal_review": self.requires_human_legal_review,
            "disclaimer": self.disclaimer,
        }

    def to_json(self, indent: int = 2) -> str:
        return json.dumps(self.to_dict(), indent=indent, ensure_ascii=False)

    def decision_log_markdown(self) -> str:
        """Human-readable, audit-ready decision log."""
        lines = [
            f"# ROLESCOPE NAVIGATOR — Decision Log",
            f"**System:** {self.system_name}",
            f"**Organisation:** {self.organisation_name}",
            f"**Deployment ID:** {self.deployment_id}",
            f"**Result ID:** {self.result_id}",
            f"**Classified at:** {self.classified_at}",
            f"**Engine:** v{self.engine_version}",
            "",
            "## Final Classification",
            f"- **Primary Role:** `{self.role.primary_role.value}`",
            f"- **Risk Tier:** `{self.risk.risk_tier.value}`",
            f"- **Overall Confidence:** `{self.overall_confidence.value}`",
            f"- **Human Legal Review Required:** {'YES' if self.requires_human_legal_review else 'No'}",
            "",
            "## Reasoning Chain",
            "",
        ]
        for i, entry in enumerate(self.decision_log, 1):
            lines.extend([
                f"### Step {i} — `{entry.rule_id}`",
                f"- **Legal reference:** {entry.legal_reference}",
                f"- **Question:** {entry.question}",
                f"- **Observed fact:** {entry.observed_fact}",
                f"- **Conclusion:** {entry.conclusion}",
                f"- **Confidence:** {entry.confidence.value}",
                "",
            ])
        if self.recommendations:
            lines.append("## Recommendations")
            for r in self.recommendations:
                lines.append(f"- {r}")
            lines.append("")
        lines.extend([
            "---",
            self.disclaimer,
            "",
            "*Cloud Dynasty · ROLESCOPE NAVIGATOR · Beyond Boundaries. Beyond Time.*",
        ])
        return "\n".join(lines)

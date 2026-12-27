"""
ROLESCOPE NAVIGATOR — Unit Tests
Cloud Dynasty
"""

import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

import pytest
from rolescope.models import (
    AIActRole,
    RiskTier,
    ConfidenceLevel,
    DeploymentContext,
)
from rolescope.engine import RoleScopeEngine


engine = RoleScopeEngine()


def test_classic_deployer_low_risk():
    """Organisation uses a third-party chatbot under its authority — deployer, limited risk."""
    ctx = DeploymentContext(
        system_name="Customer Support Chatbot",
        organisation_name="RetailCo EU",
        developed_by_org=False,
        uses_under_own_authority=True,
        interacts_directly_with_natural_persons=True,
        generates_or_manipulates_content=False,
    )
    result = engine.classify(ctx)
    assert result.role.primary_role == AIActRole.DEPLOYER
    assert result.risk.risk_tier == RiskTier.LIMITED_RISK
    assert result.risk.transparency_obligations_apply is True
    assert len(result.decision_log) > 0
    assert "Art. 3(4)" in result.role.applicable_articles


def test_classic_provider_high_risk_employment():
    """Vendor builds and sells a CV-screening tool under its own brand — provider, high-risk."""
    ctx = DeploymentContext(
        system_name="HireRank AI",
        organisation_name="HRTech GmbH",
        developed_by_org=True,
        places_on_market_under_own_name=True,
        used_for_recruitment_or_selection=True,
        performs_profiling_of_natural_persons=True,
    )
    result = engine.classify(ctx)
    assert result.role.primary_role == AIActRole.PROVIDER
    assert result.risk.risk_tier == RiskTier.HIGH_RISK
    assert "4_employment_workers_management" in [a.value for a in result.risk.annex_iii_areas]
    assert result.risk.profiling_override is True


def test_art25_upgrade_rebrand():
    """Deployer puts own trademark on high-risk system → becomes provider."""
    ctx = DeploymentContext(
        system_name="Internal Credit Model (rebranded)",
        organisation_name="BankEU",
        developed_by_org=False,
        uses_under_own_authority=True,
        puts_own_name_or_trademark_on_system=True,
        used_for_credit_scoring_or_creditworthiness=True,
        system_remains_or_becomes_high_risk_after_change=True,
    )
    result = engine.classify(ctx)
    assert result.role.primary_role == AIActRole.PROVIDER
    assert result.role.role_upgrade_triggered is True
    assert any("25" in r for r in result.role.applicable_articles)
    assert result.risk.risk_tier == RiskTier.HIGH_RISK


def test_art25_substantial_modification():
    """Substantial modification of high-risk system triggers provider status."""
    ctx = DeploymentContext(
        system_name="Fine-tuned Recruiter Model",
        organisation_name="TalentAI Corp",
        developed_by_org=False,
        uses_under_own_authority=True,
        makes_substantial_modification=True,
        system_remains_or_becomes_high_risk_after_change=True,
        used_for_recruitment_or_selection=True,
    )
    result = engine.classify(ctx)
    assert result.role.primary_role == AIActRole.PROVIDER
    assert result.role.role_upgrade_triggered is True
    assert any("substantial modification" in r.lower() for r in result.role.upgrade_reasons)


def test_prohibited_social_scoring():
    ctx = DeploymentContext(
        system_name="Citizen Score",
        organisation_name="Public Authority X",
        developed_by_org=True,
        places_on_market_under_own_name=True,
        social_scoring=True,
    )
    result = engine.classify(ctx)
    assert result.risk.risk_tier == RiskTier.PROHIBITED
    assert result.requires_human_legal_review is True


def test_importer_role():
    ctx = DeploymentContext(
        system_name="US-Model-HR-Tool",
        organisation_name="EU Reseller BV",
        org_established_in_eu=True,
        provider_established_outside_eu=True,
        makes_available_on_eu_market=True,
        places_on_market_under_own_name=False,
        developed_by_org=False,
        uses_under_own_authority=False,
    )
    result = engine.classify(ctx)
    assert result.role.primary_role == AIActRole.IMPORTER


def test_art63_derogation_narrow_task():
    """Annex III area but narrow procedural task + no significant risk → possible exit."""
    ctx = DeploymentContext(
        system_name="Form Completeness Checker",
        organisation_name="EduTech",
        developed_by_org=True,
        places_on_market_under_own_name=True,
        used_for_evaluation_of_learning_outcomes=True,
        performs_narrow_procedural_task=True,
        poses_significant_risk_of_harm=False,
        performs_profiling_of_natural_persons=False,
    )
    result = engine.classify(ctx)
    assert result.risk.art_6_3_derogation_applied is True
    assert result.risk.risk_tier != RiskTier.HIGH_RISK


def test_profiling_blocks_derogation():
    ctx = DeploymentContext(
        system_name="Student Profiler",
        organisation_name="EduTech",
        developed_by_org=True,
        places_on_market_under_own_name=True,
        used_for_evaluation_of_learning_outcomes=True,
        performs_narrow_procedural_task=True,
        poses_significant_risk_of_harm=False,
        performs_profiling_of_natural_persons=True,
    )
    result = engine.classify(ctx)
    assert result.risk.profiling_override is True
    assert result.risk.risk_tier == RiskTier.HIGH_RISK


def test_minimal_risk_default():
    ctx = DeploymentContext(
        system_name="Internal Spam Filter",
        organisation_name="CorpCo",
        developed_by_org=True,
        puts_into_service_under_own_name=True,
        interacts_directly_with_natural_persons=False,
        generates_or_manipulates_content=False,
    )
    result = engine.classify(ctx)
    assert result.role.primary_role == AIActRole.PROVIDER
    assert result.risk.risk_tier == RiskTier.MINIMAL_RISK


def test_decision_log_is_populated_and_serialisable():
    ctx = DeploymentContext(
        system_name="Test System",
        organisation_name="Test Org",
        uses_under_own_authority=True,
    )
    result = engine.classify(ctx)
    assert len(result.decision_log) >= 3
    md = result.decision_log_markdown()
    assert "ROLESCOPE NAVIGATOR" in md
    assert "Decision Log" in md
    j = result.to_json()
    assert "result_id" in j
    assert "decision_log" in j


def test_same_model_different_deployments():
    """Core product claim: same underlying model, different classification per deployment."""
    # Deployment A: pure API consumer
    ctx_a = DeploymentContext(
        system_name="Foundation Model X",
        organisation_name="AppBuilder Ltd",
        developed_by_org=False,
        uses_under_own_authority=True,
        interacts_directly_with_natural_persons=True,
    )
    # Deployment B: same model, but rebranded and used for credit scoring
    ctx_b = DeploymentContext(
        system_name="Foundation Model X (rebranded for credit)",
        organisation_name="AppBuilder Ltd",
        developed_by_org=False,
        uses_under_own_authority=True,
        puts_own_name_or_trademark_on_system=True,
        used_for_credit_scoring_or_creditworthiness=True,
        system_remains_or_becomes_high_risk_after_change=True,
        performs_profiling_of_natural_persons=True,
    )
    res_a = engine.classify(ctx_a)
    res_b = engine.classify(ctx_b)
    assert res_a.role.primary_role == AIActRole.DEPLOYER
    assert res_b.role.primary_role == AIActRole.PROVIDER
    assert res_a.risk.risk_tier == RiskTier.LIMITED_RISK
    assert res_b.risk.risk_tier == RiskTier.HIGH_RISK


if __name__ == "__main__":
    pytest.main([__file__, "-v"])

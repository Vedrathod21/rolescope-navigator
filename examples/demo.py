#!/usr/bin/env python3
"""
ROLESCOPE NAVIGATOR — Interactive / Batch Demo
Cloud Dynasty · Beyond Boundaries. Beyond Time.
"""

import sys
import os
import json

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

from rolescope.models import DeploymentContext
from rolescope.engine import RoleScopeEngine


def banner():
    print("=" * 72)
    print("  ROLESCOPE NAVIGATOR")
    print("  Deployment-level EU AI Act Role + Risk Classification Engine")
    print("  Cloud Dynasty  ·  Beyond Boundaries. Beyond Time.")
    print("=" * 72)
    print()


def run_scenario(name: str, ctx: DeploymentContext, engine: RoleScopeEngine):
    print(f"── Scenario: {name}")
    print(f"   System: {ctx.system_name}")
    print(f"   Org:    {ctx.organisation_name}")
    result = engine.classify(ctx)
    print(f"   ▶ Primary Role : {result.role.primary_role.value.upper()}")
    if result.role.role_upgrade_triggered:
        print(f"   ▶ Art. 25 Upgrade: YES")
        for r in result.role.upgrade_reasons:
            print(f"        · {r}")
    print(f"   ▶ Risk Tier    : {result.risk.risk_tier.value.upper()}")
    if result.risk.annex_iii_areas:
        print(f"   ▶ Annex III    : {[a.value for a in result.risk.annex_iii_areas]}")
    print(f"   ▶ Confidence   : {result.overall_confidence.value}")
    print(f"   ▶ Legal Review : {'REQUIRED' if result.requires_human_legal_review else 'not flagged'}")
    print()
    print("   Recommendations:")
    for rec in result.recommendations:
        print(f"     • {rec}")
    print()
    print("   Decision Log (excerpt):")
    for entry in result.decision_log[:4]:
        print(f"     [{entry.rule_id}] {entry.legal_reference}")
        print(f"         Q: {entry.question[:80]}...")
        print(f"         → {entry.conclusion[:90]}...")
    if len(result.decision_log) > 4:
        print(f"     ... +{len(result.decision_log) - 4} more steps")
    print()
    return result


def main():
    banner()
    engine = RoleScopeEngine()
    results = []

    # 1. Classic deployer of a chatbot
    results.append(
        run_scenario(
            "Classic Deployer — Customer Chatbot",
            DeploymentContext(
                system_name="SupportBot v3",
                organisation_name="ShopEU BV",
                developed_by_org=False,
                uses_under_own_authority=True,
                interacts_directly_with_natural_persons=True,
                notes="Uses third-party LLM API without fine-tuning or rebranding.",
            ),
            engine,
        )
    )

    # 2. Provider of high-risk recruitment system
    results.append(
        run_scenario(
            "Provider — CV Screening (High-Risk)",
            DeploymentContext(
                system_name="TalentRank Pro",
                organisation_name="HRVision GmbH",
                developed_by_org=True,
                places_on_market_under_own_name=True,
                used_for_recruitment_or_selection=True,
                performs_profiling_of_natural_persons=True,
            ),
            engine,
        )
    )

    # 3. Same model, different deployment — Art. 25 upgrade
    results.append(
        run_scenario(
            "Art. 25 Upgrade — Rebranded Credit Model",
            DeploymentContext(
                system_name="Foundation-X (rebranded as CreditSense)",
                organisation_name="FinApp Ltd",
                developed_by_org=False,
                uses_under_own_authority=True,
                puts_own_name_or_trademark_on_system=True,
                used_for_credit_scoring_or_creditworthiness=True,
                system_remains_or_becomes_high_risk_after_change=True,
                performs_profiling_of_natural_persons=True,
            ),
            engine,
        )
    )

    # 4. Substantial modification / fine-tuning gray zone
    results.append(
        run_scenario(
            "Substantial Modification — Fine-tuned Employment Model",
            DeploymentContext(
                system_name="OpenModel-7B fine-tuned for performance review",
                organisation_name="PeopleOps Inc",
                developed_by_org=False,
                uses_under_own_authority=True,
                makes_substantial_modification=True,
                system_remains_or_becomes_high_risk_after_change=True,
                used_for_worker_management_or_evaluation=True,
                performs_profiling_of_natural_persons=True,
            ),
            engine,
        )
    )

    # 5. Possible Art. 6(3) derogation
    results.append(
        run_scenario(
            "Possible Art. 6(3) Derogation — Narrow Procedural Task",
            DeploymentContext(
                system_name="Application Completeness Checker",
                organisation_name="UniAdmit",
                developed_by_org=True,
                places_on_market_under_own_name=True,
                used_for_access_to_education=True,
                performs_narrow_procedural_task=True,
                poses_significant_risk_of_harm=False,
                performs_profiling_of_natural_persons=False,
            ),
            engine,
        )
    )

    # 6. Prohibited
    results.append(
        run_scenario(
            "Prohibited — Social Scoring",
            DeploymentContext(
                system_name="CivicScore",
                organisation_name="Municipality Y",
                developed_by_org=True,
                puts_into_service_under_own_name=True,
                social_scoring=True,
            ),
            engine,
        )
    )

    # Write one full decision log to disk for inspection
    out_dir = os.path.join(os.path.dirname(__file__), "..", "examples", "output")
    os.makedirs(out_dir, exist_ok=True)
    sample = results[2]  # Art. 25 upgrade case
    log_path = os.path.join(out_dir, "sample_decision_log.md")
    json_path = os.path.join(out_dir, "sample_result.json")
    with open(log_path, "w", encoding="utf-8") as f:
        f.write(sample.decision_log_markdown())
    with open(json_path, "w", encoding="utf-8") as f:
        f.write(sample.to_json())
    print(f"Sample full decision log written to: {log_path}")
    print(f"Sample JSON result written to:     {json_path}")
    print()
    print("Demo complete. All scenarios classified with auditable decision logs.")
    print("Cloud Dynasty · ROLESCOPE NAVIGATOR · v1.0.0")


if __name__ == "__main__":
    main()

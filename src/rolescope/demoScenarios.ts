/**
 * ROLESCOPE NAVIGATOR — Demo Scenarios
 * Ported directly from examples/demo.py
 */

import type { DeploymentContext } from "./models.js";

export interface DemoScenario {
  id: string;
  name: string;
  context: Partial<DeploymentContext>;
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "classic-deployer-chatbot",
    name: "Classic Deployer — Customer Chatbot",
    context: {
      system_name: "SupportBot v3",
      organisation_name: "ShopEU BV",
      developed_by_org: false,
      uses_under_own_authority: true,
      interacts_directly_with_natural_persons: true,
      notes: "Uses third-party LLM API without fine-tuning or rebranding.",
    },
  },
  {
    id: "provider-cv-screening",
    name: "Provider — CV Screening (High-Risk)",
    context: {
      system_name: "TalentRank Pro",
      organisation_name: "HRVision GmbH",
      developed_by_org: true,
      places_on_market_under_own_name: true,
      used_for_recruitment_or_selection: true,
      performs_profiling_of_natural_persons: true,
    },
  },
  {
    id: "art-25-rebranded-credit",
    name: "Art. 25 Upgrade — Rebranded Credit Model",
    context: {
      system_name: "Foundation-X (rebranded as CreditSense)",
      organisation_name: "FinApp Ltd",
      developed_by_org: false,
      uses_under_own_authority: true,
      puts_own_name_or_trademark_on_system: true,
      used_for_credit_scoring_or_creditworthiness: true,
      system_remains_or_becomes_high_risk_after_change: true,
      performs_profiling_of_natural_persons: true,
    },
  },
  {
    id: "substantial-modification-employment",
    name: "Substantial Modification — Fine-tuned Employment Model",
    context: {
      system_name: "OpenModel-7B fine-tuned for performance review",
      organisation_name: "PeopleOps Inc",
      developed_by_org: false,
      uses_under_own_authority: true,
      makes_substantial_modification: true,
      system_remains_or_becomes_high_risk_after_change: true,
      used_for_worker_management_or_evaluation: true,
      performs_profiling_of_natural_persons: true,
    },
  },
  {
    id: "art-6-3-derogation-education",
    name: "Possible Art. 6(3) Derogation — Narrow Procedural Task",
    context: {
      system_name: "Application Completeness Checker",
      organisation_name: "UniAdmit",
      developed_by_org: true,
      places_on_market_under_own_name: true,
      used_for_access_to_education: true,
      performs_narrow_procedural_task: true,
      poses_significant_risk_of_harm: false,
      performs_profiling_of_natural_persons: false,
    },
  },
  {
    id: "prohibited-social-scoring",
    name: "Prohibited — Social Scoring",
    context: {
      system_name: "CivicScore",
      organisation_name: "Municipality Y",
      developed_by_org: true,
      puts_into_service_under_own_name: true,
      social_scoring: true,
    },
  },
];

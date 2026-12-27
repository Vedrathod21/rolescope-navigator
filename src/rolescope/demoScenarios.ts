/**
 * ROLESCOPE NAVIGATOR — Demo Scenarios
 * Ported directly from examples/demo.py
 */

import type { DeploymentContext } from "./models.js";

export interface DemoScenario {
  id: string;
  name: string;
  summary: string;
  context: Partial<DeploymentContext>;
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "classic-deployer-chatbot",
    name: "Classic Deployer — Customer Chatbot",
    summary: "Same Foundation Model X consumed via API without fine-tuning or rebranding.",
    context: {
      system_name: "SupportBot v3",
      model_family: "Foundation Model X",
      organisation_name: "ShopEU BV",
      intended_purpose: "Customer FAQ assistance via third-party LLM API",
      use_sector: "E-Commerce",
      developed_by_org: false,
      uses_under_own_authority: true,
      interacts_directly_with_natural_persons: true,
      notes: "Uses third-party LLM API without fine-tuning or rebranding.",
    },
  },
  {
    id: "provider-cv-screening",
    name: "Provider — CV Screening (High-Risk)",
    summary: "Proprietary recruitment model placed on the EU market with profiling enabled.",
    context: {
      system_name: "TalentRank Pro",
      model_family: "HRVision Ranker v2",
      organisation_name: "HRVision GmbH",
      intended_purpose: "Automated CV screening and candidate ranking",
      use_sector: "Employment & HR",
      developed_by_org: true,
      places_on_market_under_own_name: true,
      used_for_recruitment_or_selection: true,
      performs_profiling_of_natural_persons: true,
    },
  },
  {
    id: "art-25-rebranded-credit",
    name: "Art. 25 Upgrade — Rebranded Credit Model",
    summary: "Same Foundation Model X rebranded for credit scoring — upgrades Deployer to Provider.",
    context: {
      system_name: "CreditSense (rebranded)",
      model_family: "Foundation Model X",
      organisation_name: "FinApp Ltd",
      intended_purpose: "Consumer creditworthiness and loan risk scoring",
      use_sector: "Financial Services",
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
    summary: "Open-weight model fine-tuned for employee evaluation triggers Art. 25(1)(b).",
    context: {
      system_name: "OpenModel-7B (Performance Review)",
      model_family: "OpenModel-7B",
      organisation_name: "PeopleOps Inc",
      intended_purpose: "Quarterly employee performance scoring and promotion recommendations",
      use_sector: "Employment & HR",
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
    summary: "Annex III education domain with narrow completeness check and no significant risk.",
    context: {
      system_name: "Application Completeness Checker",
      model_family: "DocVerify Small",
      organisation_name: "UniAdmit",
      intended_purpose: "Verify whether uploaded admission documents are legible and complete",
      use_sector: "Education",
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
    summary: "Public-sector citizen scoring triggering immediate Article 5 prohibition.",
    context: {
      system_name: "CivicScore",
      model_family: "CivicNet v1",
      organisation_name: "Municipality Y",
      intended_purpose: "Cross-domain citizen reliability scoring for public service priority",
      use_sector: "Public Sector",
      developed_by_org: true,
      puts_into_service_under_own_name: true,
      social_scoring: true,
    },
  },
];

import type {
  ClassificationResult,
  ComparisonResult,
  ComplianceTaskTemplate,
  DeploymentContext,
  FactConflict,
  MissingFactItem,
} from "./rolescope/models.js";
import type { LegalProvision } from "./rolescope/legalKnowledge.js";
import type {
  AuditChainVerification,
  AuditRecord,
} from "./rolescope/audit.js";

export type {
  AuditChainVerification,
  AuditRecord,
  ClassificationResult,
  ComparisonResult,
  ComplianceTaskTemplate,
  DeploymentContext,
  FactConflict,
  LegalProvision,
  MissingFactItem,
};

export interface DemoScenario {
  id: string;
  name: string;
  summary: string;
  context: Partial<DeploymentContext>;
}

export interface SavedDeployment {
  id: string;
  saved_at: string;
  version_number: number;
  source: "custom" | "scenario";
  context: Partial<DeploymentContext>;
  result: ClassificationResult;
  markdown: string;
}

export type EvidenceCategory =
  | "technical_doc"
  | "risk_assessment"
  | "contract"
  | "fine_tuning_log"
  | "transparency_notice"
  | "legal_memo"
  | "test_report";

export type EvidenceStatus = "pending" | "verified" | "rejected";

export interface EvidenceItem {
  id: string;
  deployment_name: string;
  organisation_name: string;
  title: string;
  category: EvidenceCategory;
  filename: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  external_url: string;
  linked_rules: string[];
  status: EvidenceStatus;
  uploaded_by: string;
  uploaded_at: string;
  notes: string;
  vault_id?: string | null;
}

export type TaskStatus = "todo" | "in_progress" | "review" | "done";
export type TaskPriority = "critical" | "high" | "medium" | "low";

export interface ComplianceTask {
  id: string;
  deployment_id: string;
  deployment_name: string;
  title: string;
  article: string;
  priority: TaskPriority;
  status: TaskStatus;
  assignee: string;
  due_date: string;
  description: string;
  reviewer_comment: string;
  created_at: string;
  updated_at: string;
}

export interface OrganisationProfile {
  id: string;
  name: string;
  jurisdiction: string;
  sector: string;
  created_at: string;
}

export type WorkspaceRole =
  | "org_admin"
  | "legal_counsel"
  | "compliance_officer"
  | "ai_engineer"
  | "auditor_readonly";

export interface WorkspaceMember {
  id: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  organisation: string;
  active: boolean;
}

export interface SystemSettings {
  retention_days: number;
  require_review_on_unknowns: boolean;
  default_assessor: string;
  export_include_disclaimer: boolean;
}

export const WORKSPACE_ROLE_LABELS: Record<WorkspaceRole, string> = {
  org_admin: "Organisation Admin",
  legal_counsel: "Legal Counsel",
  compliance_officer: "Compliance Officer",
  ai_engineer: "AI / ML Engineer",
  auditor_readonly: "Auditor (Read-Only)",
};

export const WORKSPACE_ROLE_PERMISSIONS: Record<WorkspaceRole, string[]> = {
  org_admin: ["manage_org", "classify", "edit_tasks", "verify_evidence", "export_reports", "view_audit"],
  legal_counsel: ["classify", "signoff_review", "verify_evidence", "export_reports", "view_audit"],
  compliance_officer: ["classify", "edit_tasks", "verify_evidence", "export_reports", "view_audit"],
  ai_engineer: ["classify", "upload_evidence", "update_assigned_tasks"],
  auditor_readonly: ["view_registry", "view_audit", "export_reports"],
};

export const DEFAULT_SETTINGS: SystemSettings = {
  retention_days: 365,
  require_review_on_unknowns: true,
  default_assessor: "",
  export_include_disclaimer: true,
};


export type BooleanFieldKey = {
  [K in keyof DeploymentContext]: DeploymentContext[K] extends boolean
    ? K
    : never;
}[keyof DeploymentContext];

export interface FieldOption {
  key: BooleanFieldKey;
  label: string;
  hint: string;
}

export interface FieldGroup {
  id: string;
  title: string;
  articleRef: string;
  fields: FieldOption[];
}

export const DEFAULT_CONTEXT: Partial<DeploymentContext> = {
  system_name: "",
  model_family: "",
  organisation_name: "",
  intended_purpose: "",
  use_sector: "",
  assessor: "",
  notes: "",
  unknown_fields: [],
  evidence_ids: [],
  developed_by_org: false,
  commissioned_development: false,
  places_on_market_under_own_name: false,
  puts_into_service_under_own_name: false,
  uses_under_own_authority: true,
  personal_non_professional_use: false,
  org_established_in_eu: true,
  provider_established_outside_eu: false,
  makes_available_on_eu_market: false,
  is_reseller_or_marketplace: false,
  has_written_mandate_from_provider: false,
  puts_own_name_or_trademark_on_system: false,
  makes_substantial_modification: false,
  changes_intended_purpose: false,
  system_remains_or_becomes_high_risk_after_change: false,
  interacts_directly_with_natural_persons: false,
  generates_or_manipulates_content: false,
  performs_emotion_recognition: false,
  performs_biometric_categorisation: false,
  performs_remote_biometric_identification: false,
  is_safety_component_of_product: false,
  product_requires_third_party_conformity: false,
  product_under_annex_i_legislation: false,
  used_for_recruitment_or_selection: false,
  used_for_worker_management_or_evaluation: false,
  used_for_credit_scoring_or_creditworthiness: false,
  used_for_insurance_pricing_life_health: false,
  used_for_access_to_education: false,
  used_for_evaluation_of_learning_outcomes: false,
  used_for_public_benefits_eligibility: false,
  used_for_emergency_dispatch_or_triage: false,
  used_in_law_enforcement: false,
  used_in_migration_asylum_border: false,
  used_in_administration_of_justice: false,
  used_as_safety_component_critical_infra: false,
  performs_narrow_procedural_task: false,
  improves_previously_completed_human_activity: false,
  detects_decision_patterns_without_replacing: false,
  performs_preparatory_task_only: false,
  performs_profiling_of_natural_persons: false,
  poses_significant_risk_of_harm: null,
  social_scoring: false,
  subliminal_or_manipulative_techniques: false,
  exploitation_of_vulnerabilities: false,
  untargeted_facial_image_scraping: false,
  real_time_remote_biometric_id_public_spaces: false,
  emotion_recognition_workplace_or_education: false,
};

export const FIELD_GROUPS: FieldGroup[] = [
  {
    id: "role",
    title: "Development & Market Placement",
    articleRef: "Art. 3(3)–(4)",
    fields: [
      {
        key: "developed_by_org",
        label: "Developed internally by organisation",
        hint: "Built in-house rather than licensed from a third party.",
      },
      {
        key: "commissioned_development",
        label: "Commissioned development",
        hint: "Contracted another party to build the system for you.",
      },
      {
        key: "places_on_market_under_own_name",
        label: "Places on EU market under own name or trademark",
        hint: "First making available for distribution or use.",
      },
      {
        key: "puts_into_service_under_own_name",
        label: "Puts into service under own name or trademark",
        hint: "Supplies directly for first use in the EU.",
      },
      {
        key: "uses_under_own_authority",
        label: "Uses system under own authority",
        hint: "Professional operational use by your organisation.",
      },
      {
        key: "personal_non_professional_use",
        label: "Personal, non-professional use",
        hint: "Excluded from Deployer definition under Art. 3(4).",
      },
    ],
  },
  {
    id: "supply",
    title: "Supply Chain Position",
    articleRef: "Art. 3(5)–(7)",
    fields: [
      {
        key: "org_established_in_eu",
        label: "Organisation established in the EU",
        hint: "Determines Importer and Authorised Representative scope.",
      },
      {
        key: "provider_established_outside_eu",
        label: "Upstream provider established outside the EU",
        hint: "Third-country provider placing systems into the Union.",
      },
      {
        key: "makes_available_on_eu_market",
        label: "Makes system available on the EU market",
        hint: "Distributes, resells, or imports commercially.",
      },
      {
        key: "is_reseller_or_marketplace",
        label: "Reseller, integrator, or marketplace",
        hint: "Downstream supply without being Provider or Importer.",
      },
      {
        key: "has_written_mandate_from_provider",
        label: "Holds written mandate from provider",
        hint: "Acts as Authorised Representative under Art. 3(5).",
      },
    ],
  },
  {
    id: "art25",
    title: "Role-Upgrade Triggers & Gray Zones",
    articleRef: "Art. 25",
    fields: [
      {
        key: "puts_own_name_or_trademark_on_system",
        label: "Applies own name or trademark (rebranding)",
        hint: "White-labeling a high-risk AI system already on the market.",
      },
      {
        key: "makes_substantial_modification",
        label: "Makes substantial modification or fine-tuning",
        hint: "Alters performance, compliance, or risk profile.",
      },
      {
        key: "changes_intended_purpose",
        label: "Changes intended purpose",
        hint: "Uses system outside upstream provider documentation.",
      },
      {
        key: "system_remains_or_becomes_high_risk_after_change",
        label: "System remains or becomes high-risk after change",
        hint: "Required for Art. 25(1)(b) and (c) upgrades.",
      },
    ],
  },
  {
    id: "transparency",
    title: "Transparency & Product Safety",
    articleRef: "Art. 50 · Art. 6(1) · Annex I",
    fields: [
      {
        key: "interacts_directly_with_natural_persons",
        label: "Interacts directly with natural persons",
        hint: "Chatbots, voice assistants, or conversational interfaces.",
      },
      {
        key: "generates_or_manipulates_content",
        label: "Generates or manipulates audio, image, video, or text",
        hint: "Triggers disclosure/marking obligations under Art. 50.",
      },
      {
        key: "performs_emotion_recognition",
        label: "Performs emotion recognition",
        hint: "Also triggers Annex III biometrics area.",
      },
      {
        key: "performs_biometric_categorisation",
        label: "Performs biometric categorisation",
        hint: "Categorises persons based on biometric data.",
      },
      {
        key: "performs_remote_biometric_identification",
        label: "Performs remote biometric identification",
        hint: "Identifies individuals at a distance from biometric traits.",
      },
      {
        key: "is_safety_component_of_product",
        label: "Safety component of a regulated product",
        hint: "E.g. machinery, medical device, aviation, or toy.",
      },
      {
        key: "product_under_annex_i_legislation",
        label: "Covered by Annex I harmonisation legislation",
        hint: "Product subject to EU sectoral safety law.",
      },
      {
        key: "product_requires_third_party_conformity",
        label: "Requires third-party conformity assessment",
        hint: "All three Annex I flags trigger Art. 6(1) high-risk.",
      },
    ],
  },
  {
    id: "annex3",
    title: "Annex III High-Risk Use Cases",
    articleRef: "Art. 6(2) · Annex III",
    fields: [
      {
        key: "used_for_recruitment_or_selection",
        label: "Recruitment, CV screening, or candidate selection",
        hint: "Annex III area 4 (Employment).",
      },
      {
        key: "used_for_worker_management_or_evaluation",
        label: "Worker management, task allocation, or evaluation",
        hint: "Annex III area 4 (Employment).",
      },
      {
        key: "used_for_credit_scoring_or_creditworthiness",
        label: "Credit scoring or creditworthiness assessment",
        hint: "Annex III area 5 (Essential Services).",
      },
      {
        key: "used_for_insurance_pricing_life_health",
        label: "Risk assessment & pricing in life/health insurance",
        hint: "Annex III area 5 (Essential Services).",
      },
      {
        key: "used_for_public_benefits_eligibility",
        label: "Eligibility for essential public assistance/benefits",
        hint: "Annex III area 5 (Essential Services).",
      },
      {
        key: "used_for_emergency_dispatch_or_triage",
        label: "Emergency call dispatch or medical triage",
        hint: "Annex III area 5 (Essential Services).",
      },
      {
        key: "used_for_access_to_education",
        label: "Access, admission, or assignment in education",
        hint: "Annex III area 3 (Education).",
      },
      {
        key: "used_for_evaluation_of_learning_outcomes",
        label: "Evaluation of learning outcomes or exam grading",
        hint: "Annex III area 3 (Education).",
      },
      {
        key: "used_as_safety_component_critical_infra",
        label: "Safety component in critical infrastructure",
        hint: "Annex III area 2 (Critical Infrastructure).",
      },
      {
        key: "used_in_law_enforcement",
        label: "Law enforcement risk assessment or evidence",
        hint: "Annex III area 6 (Law Enforcement).",
      },
      {
        key: "used_in_migration_asylum_border",
        label: "Migration, asylum, or border control",
        hint: "Annex III area 7 (Migration & Border).",
      },
      {
        key: "used_in_administration_of_justice",
        label: "Administration of justice or democratic processes",
        hint: "Annex III area 8 (Justice).",
      },
    ],
  },
  {
    id: "derogation",
    title: "Article 6(3) Derogation & Profiling Override",
    articleRef: "Art. 6(3)",
    fields: [
      {
        key: "performs_narrow_procedural_task",
        label: "Performs a narrow procedural task",
        hint: "Art. 6(3)(a) exit condition.",
      },
      {
        key: "improves_previously_completed_human_activity",
        label: "Improves result of previously completed human activity",
        hint: "Art. 6(3)(b) exit condition.",
      },
      {
        key: "detects_decision_patterns_without_replacing",
        label: "Detects decision patterns without replacing human judgment",
        hint: "Art. 6(3)(c) exit condition.",
      },
      {
        key: "performs_preparatory_task_only",
        label: "Performs a preparatory task only",
        hint: "Art. 6(3)(d) exit condition.",
      },
      {
        key: "performs_profiling_of_natural_persons",
        label: "Performs profiling of natural persons",
        hint: "Hard override: blocks Art. 6(3) exit and keeps system high-risk.",
      },
    ],
  },
  {
    id: "prohibited",
    title: "Prohibited AI Practices",
    articleRef: "Art. 5",
    fields: [
      {
        key: "social_scoring",
        label: "Social scoring leading to detrimental treatment",
        hint: "Prohibited under Art. 5.",
      },
      {
        key: "subliminal_or_manipulative_techniques",
        label: "Subliminal or manipulative techniques causing harm",
        hint: "Prohibited under Art. 5.",
      },
      {
        key: "exploitation_of_vulnerabilities",
        label: "Exploitation of age, disability, or social vulnerabilities",
        hint: "Prohibited under Art. 5.",
      },
      {
        key: "untargeted_facial_image_scraping",
        label: "Untargeted scraping of facial images for recognition DBs",
        hint: "Prohibited under Art. 5.",
      },
      {
        key: "real_time_remote_biometric_id_public_spaces",
        label: "Real-time remote biometric ID in publicly accessible spaces",
        hint: "Prohibited under Art. 5 subject to strict legal exceptions.",
      },
      {
        key: "emotion_recognition_workplace_or_education",
        label: "Emotion recognition in workplace or education",
        hint: "Prohibited under Art. 5 except medical/safety reasons.",
      },
    ],
  },
];

export const ANNEX_III_LABELS: Record<string, string> = {
  "1_biometrics": "1. Biometrics",
  "2_critical_infrastructure": "2. Critical Infrastructure",
  "3_education_vocational_training": "3. Education & Training",
  "4_employment_workers_management": "4. Employment & Workers",
  "5_essential_private_public_services": "5. Essential Services",
  "6_law_enforcement": "6. Law Enforcement",
  "7_migration_asylum_border": "7. Migration & Border",
  "8_administration_justice_democratic": "8. Justice & Democracy",
};

export const EVIDENCE_CATEGORY_LABELS: Record<EvidenceCategory, string> = {
  technical_doc: "Technical Documentation",
  risk_assessment: "Risk Assessment",
  contract: "Contract / Mandate",
  fine_tuning_log: "Fine-Tuning Log",
  transparency_notice: "Transparency Notice",
  legal_memo: "Legal Memorandum",
  test_report: "Test / Eval Report",
};

export const ROLE_LABELS: Record<string, string> = {
  provider: "Provider",
  deployer: "Deployer",
  importer: "Importer",
  distributor: "Distributor",
  authorised_representative: "Authorised Representative",
  product_manufacturer: "Product Manufacturer",
  multiple: "Multiple Roles",
  unknown: "Unclassified",
};

export const RISK_LABELS: Record<string, string> = {
  prohibited: "Prohibited",
  high_risk: "High-Risk",
  limited_risk: "Limited-Risk",
  minimal_risk: "Minimal-Risk",
  unclassified: "Unclassified",
};

export const CONFIDENCE_LABELS: Record<string, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
  requires_legal_review: "Legal Review Required",
};

export const RISK_TEXT_COLORS: Record<string, string> = {
  prohibited: "text-red-300",
  high_risk: "text-[#E4C78B]",
  limited_risk: "text-sky-300",
  minimal_risk: "text-emerald-300",
  unclassified: "text-[#929CAB]",
};

export const RISK_BAR_COLORS: Record<string, string> = {
  prohibited: "bg-red-500/85",
  high_risk: "bg-[#C8A96B]",
  limited_risk: "bg-[#315D91]",
  minimal_risk: "bg-emerald-500/80",
};

export interface GrayZonePlaybookItem {
  id: string;
  title: string;
  article: string;
  riskSummary: string;
  explanation: string;
  evidenceToKeep: string;
  scenarioId: string;
  comparePair?: [string, string];
}

export const GRAY_ZONE_PLAYBOOK: GrayZonePlaybookItem[] = [
  {
    id: "api-consumer",
    title: "Third-Party API Consumption",
    article: "Art. 3(4) · Art. 50",
    riskSummary: "Usually Deployer · Limited-Risk",
    explanation:
      "Consuming an unmodified foundation model via API under the upstream provider's intended purpose keeps the organisation in the Deployer role. Transparency notices still apply when users interact directly with AI.",
    evidenceToKeep:
      "Vendor terms, intended-purpose documentation, confirmation of no rebranding or weight modification.",
    scenarioId: "classic-deployer-chatbot",
  },
  {
    id: "rebranding",
    title: "White-Labeling & Rebranding",
    article: "Art. 25(1)(a)",
    riskSummary: "Upgrades to Provider · High-Risk",
    explanation:
      "Placing your own name or trademark on a high-risk AI system already on the market reclassifies the deployer or distributor as the legal Provider with full conformity assessment responsibilities.",
    evidenceToKeep:
      "Product naming guidelines, contract allocation with upstream vendor, conformity documentation.",
    scenarioId: "art-25-rebranded-credit",
    comparePair: ["classic-deployer-chatbot", "art-25-rebranded-credit"],
  },
  {
    id: "fine-tuning",
    title: "Fine-Tuning & Substantial Modification",
    article: "Art. 25(1)(b)",
    riskSummary: "Upgrades to Provider · High-Risk",
    explanation:
      "Fine-tuning open-weight or third-party models for high-risk tasks such as worker evaluation or credit decisions may cross the substantial-modification threshold, triggering full Provider duties.",
    evidenceToKeep:
      "Training/fine-tuning changelog, pre- vs post-modification benchmark results, legal sign-off.",
    scenarioId: "substantial-modification-employment",
  },
  {
    id: "derogation",
    title: "Article 6(3) Narrow-Task Derogation",
    article: "Art. 6(3) · Art. 49(2)",
    riskSummary: "Exits High-Risk only if documented",
    explanation:
      "Systems inside an Annex III area may exit high-risk only if they perform a narrow procedural or preparatory task, pose no significant risk of harm, and do NOT profile natural persons.",
    evidenceToKeep:
      "Written significant-risk assessment, confirmation that profiling is absent, Art. 49(2) registration.",
    scenarioId: "art-6-3-derogation-education",
  },
];

export function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * ROLESCOPE NAVIGATOR — Legal Intelligence Catalog
 * Authoritative references strictly to Regulation (EU) 2024/1689 (EU AI Act).
 *
 * Publication date (Official Journal): 2024-07-12
 * Entry into force: 2024-08-01
 * Official source: https://eur-lex.europa.eu/eli/reg/2024/1689/oj
 *
 * NOTE: Enacted law is clearly separated from guidance and interpretations.
 * Rule updates require explicit human verification and version bump.
 */

export type LegalSourceStatus =
  | "enacted_law"
  | "official_guidance"
  | "interpretation";

export interface LegalProvision {
  id: string;
  reference: string;
  title: string;
  category:
    | "definition"
    | "role_upgrade"
    | "prohibition"
    | "risk_classification"
    | "transparency"
    | "governance";
  status: LegalSourceStatus;
  summary: string;
  effective_note: string;
  applies_from: string;
  source_title: string;
  source_url: string;
  published_date: string;
  mapped_rules: string[];
  last_verified: string;
}

export const EUR_LEX_AI_ACT_URL =
  "https://eur-lex.europa.eu/eli/reg/2024/1689/oj";

export const LEGAL_CATALOG_VERSION = "2026.02";

export const LEGAL_PROVISIONS: LegalProvision[] = [
  {
    id: "art-3-3",
    reference: "Art. 3(3)",
    title: "Definition of Provider",
    category: "definition",
    status: "enacted_law",
    summary:
      "A natural or legal person, public authority, agency or other body that develops an AI system or GPAI model or has one developed and places it on the market or puts it into service under its own name or trademark, whether for payment or free of charge.",
    effective_note: "Definitions apply from general application date.",
    applies_from: "2026-08-02",
    source_title: "Regulation (EU) 2024/1689 — Article 3(3)",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2024-07-12",
    mapped_rules: ["R-02", "R-G1"],
    last_verified: "2026-02-01",
  },
  {
    id: "art-3-4",
    reference: "Art. 3(4)",
    title: "Definition of Deployer",
    category: "definition",
    status: "enacted_law",
    summary:
      "A natural or legal person, public authority, agency or other body using an AI system under its authority, except where the AI system is used in the course of a personal non-professional activity.",
    effective_note: "Personal non-professional activities are excluded.",
    applies_from: "2026-08-02",
    source_title: "Regulation (EU) 2024/1689 — Article 3(4)",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2024-07-12",
    mapped_rules: ["R-01", "R-07"],
    last_verified: "2026-02-01",
  },
  {
    id: "art-3-5",
    reference: "Art. 3(5)",
    title: "Definition of Authorised Representative",
    category: "definition",
    status: "enacted_law",
    summary:
      "A natural or legal person located or established in the Union who has received and accepted a written mandate from a provider to perform obligations and procedures under the Regulation.",
    effective_note: "Relevant for third-country providers placing systems on the EU market.",
    applies_from: "2026-08-02",
    source_title: "Regulation (EU) 2024/1689 — Article 3(5)",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2024-07-12",
    mapped_rules: ["R-06"],
    last_verified: "2026-02-01",
  },
  {
    id: "art-3-6",
    reference: "Art. 3(6)",
    title: "Definition of Importer",
    category: "definition",
    status: "enacted_law",
    summary:
      "A natural or legal person located or established in the Union that places on the market an AI system bearing the name or trademark of a natural or legal person established outside the Union.",
    effective_note: "Distinct from Provider when not applying own trademark.",
    applies_from: "2026-08-02",
    source_title: "Regulation (EU) 2024/1689 — Article 3(6)",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2024-07-12",
    mapped_rules: ["R-04"],
    last_verified: "2026-02-01",
  },
  {
    id: "art-3-7",
    reference: "Art. 3(7)",
    title: "Definition of Distributor",
    category: "definition",
    status: "enacted_law",
    summary:
      "A natural or legal person in the supply chain, other than the provider or the importer, that makes an AI system available on the Union market.",
    effective_note: "Applies to downstream resellers and marketplaces.",
    applies_from: "2026-08-02",
    source_title: "Regulation (EU) 2024/1689 — Article 3(7)",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2024-07-12",
    mapped_rules: ["R-05"],
    last_verified: "2026-02-01",
  },
  {
    id: "art-5",
    reference: "Art. 5",
    title: "Prohibited AI Practices",
    category: "prohibition",
    status: "enacted_law",
    summary:
      "Prohibits AI practices posing unacceptable risk, including manipulative/subliminal techniques causing significant harm, exploitation of vulnerabilities, social scoring, untargeted facial-image scraping, certain real-time remote biometric identification in public spaces, and emotion recognition in workplaces or education (subject to narrow exceptions).",
    effective_note: "First substantive obligations to enter into application under Art. 113.",
    applies_from: "2025-02-02",
    source_title: "Regulation (EU) 2024/1689 — Article 5",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2024-07-12",
    mapped_rules: ["K-01"],
    last_verified: "2026-02-01",
  },
  {
    id: "art-6-1-annex-i",
    reference: "Art. 6(1) + Annex I",
    title: "High-Risk AI Systems — Product Safety Route",
    category: "risk_classification",
    status: "enacted_law",
    summary:
      "An AI system is high-risk if it is intended as a safety component of a product (or is itself a product) covered by Union harmonisation legislation listed in Annex I and is required to undergo third-party conformity assessment under that legislation.",
    effective_note: "Extended transition period under Art. 113(c).",
    applies_from: "2027-08-02",
    source_title: "Regulation (EU) 2024/1689 — Article 6(1) & Annex I",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2024-07-12",
    mapped_rules: ["K-02"],
    last_verified: "2026-02-01",
  },
  {
    id: "art-6-2-annex-iii",
    reference: "Art. 6(2) + Annex III",
    title: "High-Risk AI Systems — Standalone Use-Case Route",
    category: "risk_classification",
    status: "enacted_law",
    summary:
      "AI systems listed in the eight Annex III areas (biometrics, critical infrastructure, education, employment, essential private/public services, law enforcement, migration/asylum/border control, justice & democratic processes) are classified as high-risk unless Art. 6(3) applies.",
    effective_note: "General application date for high-risk obligations.",
    applies_from: "2026-08-02",
    source_title: "Regulation (EU) 2024/1689 — Article 6(2) & Annex III",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2024-07-12",
    mapped_rules: ["K-03"],
    last_verified: "2026-02-01",
  },
  {
    id: "art-6-3",
    reference: "Art. 6(3)",
    title: "Derogation from Annex III & Profiling Override",
    category: "risk_classification",
    status: "enacted_law",
    summary:
      "An Annex III system is not high-risk if it poses no significant risk of harm and performs a narrow procedural task, improves a previously completed human activity, detects decision-making patterns without replacing human assessment, or performs a preparatory task. However, profiling of natural persons is always high-risk.",
    effective_note: "Requires documented assessment and Art. 49(2) EU database registration.",
    applies_from: "2026-08-02",
    source_title: "Regulation (EU) 2024/1689 — Article 6(3)",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2024-07-12",
    mapped_rules: ["K-04", "K-05"],
    last_verified: "2026-02-01",
  },
  {
    id: "art-25",
    reference: "Art. 25",
    title: "Responsibilities Along the AI Value Chain (Role Upgrade)",
    category: "role_upgrade",
    status: "enacted_law",
    summary:
      "Any distributor, importer, deployer or other third party is considered a Provider of a high-risk AI system if it puts its name or trademark on a high-risk system, makes a substantial modification so that it remains high-risk, or modifies the intended purpose so that it becomes high-risk.",
    effective_note: "Core trigger for rebranding, fine-tuning, and purpose-change governance.",
    applies_from: "2026-08-02",
    source_title: "Regulation (EU) 2024/1689 — Article 25",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2024-07-12",
    mapped_rules: ["R-03"],
    last_verified: "2026-02-01",
  },
  {
    id: "art-16-26",
    reference: "Art. 16 & Art. 26",
    title: "Provider and Deployer Core Obligations",
    category: "governance",
    status: "enacted_law",
    summary:
      "Article 16 specifies obligations of providers of high-risk AI systems (quality management, technical documentation, conformity assessment, logging, corrective actions). Article 26 specifies obligations of deployers (use per instructions, human oversight, input data relevance, log retention of at least 6 months, worker notification).",
    effective_note: "Applies to high-risk AI deployments from general application date.",
    applies_from: "2026-08-02",
    source_title: "Regulation (EU) 2024/1689 — Articles 16 & 26",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2024-07-12",
    mapped_rules: ["R-02", "R-03", "R-07"],
    last_verified: "2026-02-01",
  },
  {
    id: "art-49-2",
    reference: "Art. 49(2)",
    title: "Registration of Art. 6(3) Non-High-Risk Assessments",
    category: "governance",
    status: "enacted_law",
    summary:
      "Providers concluding that an Annex III AI system is not high-risk pursuant to Article 6(3) must register themselves and the system in the EU database before placing on the market or putting into service.",
    effective_note: "Mandatory documentation check when relying on Art. 6(3) exit.",
    applies_from: "2026-08-02",
    source_title: "Regulation (EU) 2024/1689 — Article 49(2)",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2024-07-12",
    mapped_rules: ["K-05"],
    last_verified: "2026-02-01",
  },
  {
    id: "art-50",
    reference: "Art. 50",
    title: "Transparency Obligations for Providers & Deployers",
    category: "transparency",
    status: "enacted_law",
    summary:
      "Requires informing natural persons when they interact with an AI system (unless obvious), marking synthetic audio/image/video/text outputs in machine-readable format, and disclosing emotion recognition, biometric categorisation, or deepfakes.",
    effective_note: "Applies to limited-risk and interactive/generative deployments.",
    applies_from: "2026-08-02",
    source_title: "Regulation (EU) 2024/1689 — Article 50",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2024-07-12",
    mapped_rules: ["K-06"],
    last_verified: "2026-02-01",
  },
  {
    id: "int-api-boundary",
    reference: "Operational Interpretation",
    title: "API Consumption vs. Substantial Modification Boundary",
    category: "governance",
    status: "interpretation",
    summary:
      "Consuming a foundation model API unmodified within its provider-documented intended purpose generally preserves Deployer status. Fine-tuning weights, materially modifying safety guardrails, or changing decision thresholds for high-risk tasks requires case-by-case legal assessment under Art. 25(1)(b)–(c).",
    effective_note: "Internal governance guidance — not enacted statutory text. Confirm with qualified counsel.",
    applies_from: "2026-08-02",
    source_title: "ROLESCOPE Practitioner Guidance (non-binding)",
    source_url: EUR_LEX_AI_ACT_URL,
    published_date: "2026-02-01",
    mapped_rules: ["R-03", "R-G1", "K-05"],
    last_verified: "2026-02-01",
  },
];

export function getProvisionsForRule(ruleId: string): LegalProvision[] {
  return LEGAL_PROVISIONS.filter((p) => p.mapped_rules.includes(ruleId));
}

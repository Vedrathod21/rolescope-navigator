import React, { useEffect, useState } from "react";
import type {
  ClassificationResult,
  DeploymentContext,
} from "./rolescope/models.js";

interface DemoScenario {
  id: string;
  name: string;
  context: Partial<DeploymentContext>;
}

const DEFAULT_CONTEXT: Partial<DeploymentContext> = {
  system_name: "",
  organisation_name: "",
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
  intended_purpose: "",
  use_sector: "",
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
  notes: "",
  assessor: "",
};

type BooleanFieldKey = {
  [K in keyof DeploymentContext]: DeploymentContext[K] extends boolean
    ? K
    : never;
}[keyof DeploymentContext];

interface FieldGroup {
  title: string;
  fields: Array<{ key: BooleanFieldKey; label: string }>;
}

const FIELD_GROUPS: FieldGroup[] = [
  {
    title: "Development & Market Placement (Art. 3)",
    fields: [
      { key: "developed_by_org", label: "Developed by organisation" },
      { key: "commissioned_development", label: "Commissioned development" },
      {
        key: "places_on_market_under_own_name",
        label: "Places on market under own name",
      },
      {
        key: "puts_into_service_under_own_name",
        label: "Puts into service under own name",
      },
      {
        key: "uses_under_own_authority",
        label: "Uses under own authority",
      },
      {
        key: "personal_non_professional_use",
        label: "Personal non-professional use",
      },
    ],
  },
  {
    title: "Supply Chain (Art. 3(5)–(7))",
    fields: [
      { key: "org_established_in_eu", label: "Organisation established in EU" },
      {
        key: "provider_established_outside_eu",
        label: "Provider established outside EU",
      },
      {
        key: "makes_available_on_eu_market",
        label: "Makes available on EU market",
      },
      {
        key: "is_reseller_or_marketplace",
        label: "Is reseller or marketplace",
      },
      {
        key: "has_written_mandate_from_provider",
        label: "Has written mandate from provider",
      },
    ],
  },
  {
    title: "Article 25 Role-Upgrade Triggers",
    fields: [
      {
        key: "puts_own_name_or_trademark_on_system",
        label: "Puts own name/trademark on system",
      },
      {
        key: "makes_substantial_modification",
        label: "Makes substantial modification",
      },
      { key: "changes_intended_purpose", label: "Changes intended purpose" },
      {
        key: "system_remains_or_becomes_high_risk_after_change",
        label: "Remains or becomes high-risk after change",
      },
    ],
  },
  {
    title: "Intended Purpose, Art. 50 & Annex I",
    fields: [
      {
        key: "interacts_directly_with_natural_persons",
        label: "Interacts directly with natural persons (Art. 50)",
      },
      {
        key: "generates_or_manipulates_content",
        label: "Generates or manipulates content (Art. 50)",
      },
      {
        key: "performs_emotion_recognition",
        label: "Performs emotion recognition",
      },
      {
        key: "performs_biometric_categorisation",
        label: "Performs biometric categorisation",
      },
      {
        key: "performs_remote_biometric_identification",
        label: "Performs remote biometric identification",
      },
      {
        key: "is_safety_component_of_product",
        label: "Safety component of a product (Annex I)",
      },
      {
        key: "product_under_annex_i_legislation",
        label: "Product under Annex I legislation",
      },
      {
        key: "product_requires_third_party_conformity",
        label: "Requires third-party conformity assessment",
      },
    ],
  },
  {
    title: "Annex III High-Risk Areas",
    fields: [
      {
        key: "used_for_recruitment_or_selection",
        label: "Recruitment or selection",
      },
      {
        key: "used_for_worker_management_or_evaluation",
        label: "Worker management or evaluation",
      },
      {
        key: "used_for_credit_scoring_or_creditworthiness",
        label: "Credit scoring / creditworthiness",
      },
      {
        key: "used_for_insurance_pricing_life_health",
        label: "Life/health insurance pricing",
      },
      {
        key: "used_for_access_to_education",
        label: "Access to education",
      },
      {
        key: "used_for_evaluation_of_learning_outcomes",
        label: "Evaluation of learning outcomes",
      },
      {
        key: "used_for_public_benefits_eligibility",
        label: "Public benefits eligibility",
      },
      {
        key: "used_for_emergency_dispatch_or_triage",
        label: "Emergency dispatch or triage",
      },
      { key: "used_in_law_enforcement", label: "Law enforcement" },
      {
        key: "used_in_migration_asylum_border",
        label: "Migration, asylum & border control",
      },
      {
        key: "used_in_administration_of_justice",
        label: "Administration of justice",
      },
      {
        key: "used_as_safety_component_critical_infra",
        label: "Safety component — critical infrastructure",
      },
    ],
  },
  {
    title: "Art. 6(3) Derogation & Profiling",
    fields: [
      {
        key: "performs_narrow_procedural_task",
        label: "Narrow procedural task (Art. 6(3)(a))",
      },
      {
        key: "improves_previously_completed_human_activity",
        label: "Improves completed human activity (Art. 6(3)(b))",
      },
      {
        key: "detects_decision_patterns_without_replacing",
        label: "Detects patterns without replacing human (Art. 6(3)(c))",
      },
      {
        key: "performs_preparatory_task_only",
        label: "Preparatory task only (Art. 6(3)(d))",
      },
      {
        key: "performs_profiling_of_natural_persons",
        label: "Performs profiling of natural persons (override)",
      },
    ],
  },
  {
    title: "Prohibited Practices (Art. 5)",
    fields: [
      { key: "social_scoring", label: "Social scoring" },
      {
        key: "subliminal_or_manipulative_techniques",
        label: "Subliminal / manipulative techniques",
      },
      {
        key: "exploitation_of_vulnerabilities",
        label: "Exploitation of vulnerabilities",
      },
      {
        key: "untargeted_facial_image_scraping",
        label: "Untargeted facial image scraping",
      },
      {
        key: "real_time_remote_biometric_id_public_spaces",
        label: "Real-time remote biometric ID in public spaces",
      },
      {
        key: "emotion_recognition_workplace_or_education",
        label: "Emotion recognition in workplace or education",
      },
    ],
  },
];

function downloadText(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [scenarios, setScenarios] = useState<DemoScenario[]>([]);
  const [activeScenarioId, setActiveScenarioId] = useState<string>("");
  const [context, setContext] =
    useState<Partial<DeploymentContext>>(DEFAULT_CONTEXT);
  const [result, setResult] = useState<ClassificationResult | null>(null);
  const [markdown, setMarkdown] = useState<string>("");
  const [outputTab, setOutputTab] = useState<"summary" | "markdown" | "json">(
    "summary"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  async function runClassify(payload: Partial<DeploymentContext>) {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw new Error(`Request failed (${response.status})`);
      }
      const data = (await response.json()) as {
        result: ClassificationResult;
        markdown: string;
      };
      setResult(data.result);
      setMarkdown(data.markdown);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to run classification."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetch("/api/scenarios")
      .then((res) => res.json())
      .then((data: { scenarios: DemoScenario[] }) => {
        const list = data.scenarios ?? [];
        setScenarios(list);
        const initial = list[2] ?? list[0];
        if (initial) {
          const merged = { ...DEFAULT_CONTEXT, ...initial.context };
          setActiveScenarioId(initial.id);
          setContext(merged);
          void runClassify(merged);
        }
      })
      .catch(() => {
        setError("Failed to load demo scenarios.");
      });
  }, []);

  function selectScenario(scenario: DemoScenario) {
    const merged = { ...DEFAULT_CONTEXT, ...scenario.context };
    setActiveScenarioId(scenario.id);
    setContext(merged);
    void runClassify(merged);
  }

  function updateBoolean(key: BooleanFieldKey, value: boolean) {
    setActiveScenarioId("");
    setContext((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runClassify(context);
  }

  async function copyOutput(kind: "markdown" | "json") {
    const text =
      kind === "markdown" ? markdown : JSON.stringify(result, null, 2);
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1800);
  }

  return (
    <div className="page">
      <header className="header">
        <div>
          <p className="brand">Cloud Dynasty</p>
          <h1>ROLESCOPE NAVIGATOR</h1>
          <p className="subtitle">
            Deployment-level EU AI Act Role + Risk Classification Engine
          </p>
        </div>
        <span className="version">v1.0.0</span>
      </header>

      <section className="card">
        <div className="section-head">
          <h2>Demo Scenarios</h2>
          <span className="muted">
            Select a scenario to populate the DeploymentContext and classify
          </span>
        </div>
        <div className="scenario-grid">
          {scenarios.map((scenario) => (
            <button
              key={scenario.id}
              type="button"
              className={`scenario-btn ${
                activeScenarioId === scenario.id ? "active" : ""
              }`}
              onClick={() => selectScenario(scenario)}
            >
              <strong>{scenario.name}</strong>
              <span className="scenario-meta">
                {scenario.context.system_name} ·{" "}
                {scenario.context.organisation_name}
              </span>
            </button>
          ))}
        </div>
      </section>

      <main className="layout">
        <form className="card form-panel" onSubmit={handleSubmit}>
          <div className="section-head">
            <h2>DeploymentContext</h2>
            <div className="btn-row">
              <button
                type="button"
                className="btn secondary"
                onClick={() => {
                  setActiveScenarioId("");
                  setContext(DEFAULT_CONTEXT);
                }}
              >
                Reset
              </button>
              <button type="submit" className="btn primary" disabled={loading}>
                {loading ? "Classifying..." : "Classify Deployment"}
              </button>
            </div>
          </div>

          <div className="text-grid">
            <label>
              System Name
              <input
                type="text"
                value={context.system_name ?? ""}
                onChange={(e) => {
                  setActiveScenarioId("");
                  setContext((prev) => ({
                    ...prev,
                    system_name: e.target.value,
                  }));
                }}
                placeholder="e.g. TalentRank Pro"
              />
            </label>
            <label>
              Organisation Name
              <input
                type="text"
                value={context.organisation_name ?? ""}
                onChange={(e) => {
                  setActiveScenarioId("");
                  setContext((prev) => ({
                    ...prev,
                    organisation_name: e.target.value,
                  }));
                }}
                placeholder="e.g. HRVision GmbH"
              />
            </label>
            <label>
              Intended Purpose
              <input
                type="text"
                value={context.intended_purpose ?? ""}
                onChange={(e) => {
                  setActiveScenarioId("");
                  setContext((prev) => ({
                    ...prev,
                    intended_purpose: e.target.value,
                  }));
                }}
              />
            </label>
            <label>
              Use Sector
              <input
                type="text"
                value={context.use_sector ?? ""}
                onChange={(e) => {
                  setActiveScenarioId("");
                  setContext((prev) => ({
                    ...prev,
                    use_sector: e.target.value,
                  }));
                }}
              />
            </label>
            <label>
              Significant Risk of Harm (Art. 6(3))
              <select
                value={
                  context.poses_significant_risk_of_harm === null ||
                  context.poses_significant_risk_of_harm === undefined
                    ? "unknown"
                    : String(context.poses_significant_risk_of_harm)
                }
                onChange={(e) => {
                  setActiveScenarioId("");
                  const val = e.target.value;
                  setContext((prev) => ({
                    ...prev,
                    poses_significant_risk_of_harm:
                      val === "unknown" ? null : val === "true",
                  }));
                }}
              >
                <option value="unknown">Unknown</option>
                <option value="false">False (no significant risk)</option>
                <option value="true">True (significant risk indicated)</option>
              </select>
            </label>
            <label>
              Assessor
              <input
                type="text"
                value={context.assessor ?? ""}
                onChange={(e) => {
                  setActiveScenarioId("");
                  setContext((prev) => ({ ...prev, assessor: e.target.value }));
                }}
              />
            </label>
          </div>

          <label className="notes-field">
            Notes
            <textarea
              rows={2}
              value={context.notes ?? ""}
              onChange={(e) => {
                setActiveScenarioId("");
                setContext((prev) => ({ ...prev, notes: e.target.value }));
              }}
            />
          </label>

          {FIELD_GROUPS.map((group) => (
            <fieldset key={group.title} className="group">
              <legend>{group.title}</legend>
              <div className="checkbox-grid">
                {group.fields.map((field) => (
                  <label key={field.key} className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={Boolean(context[field.key])}
                      onChange={(e) =>
                        updateBoolean(field.key, e.target.checked)
                      }
                    />
                    <span>{field.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </form>

        <section className="card result-panel">
          <div className="section-head">
            <h2>ClassificationResult</h2>
            <div className="btn-row">
              <button
                type="button"
                className={`tab-btn ${outputTab === "summary" ? "active" : ""}`}
                onClick={() => setOutputTab("summary")}
              >
                Decision Log
              </button>
              <button
                type="button"
                className={`tab-btn ${
                  outputTab === "markdown" ? "active" : ""
                }`}
                onClick={() => setOutputTab("markdown")}
              >
                Markdown
              </button>
              <button
                type="button"
                className={`tab-btn ${outputTab === "json" ? "active" : ""}`}
                onClick={() => setOutputTab("json")}
              >
                JSON
              </button>
            </div>
          </div>

          {error && <div className="error-box">{error}</div>}

          {!result && !error && (
            <p className="muted">Run a classification to inspect results.</p>
          )}

          {result && (
            <>
              <div className="metrics">
                <div className="metric">
                  <span className="metric-label">Primary Role</span>
                  <strong className="metric-value">
                    {result.role.primary_role}
                  </strong>
                  {result.role.secondary_roles.length > 0 && (
                    <span className="muted">
                      Secondary: {result.role.secondary_roles.join(", ")}
                    </span>
                  )}
                </div>
                <div className="metric">
                  <span className="metric-label">Risk Tier</span>
                  <strong
                    className={`metric-value tier-${result.risk.risk_tier}`}
                  >
                    {result.risk.risk_tier}
                  </strong>
                  {result.risk.annex_iii_areas.length > 0 && (
                    <span className="muted">
                      {result.risk.annex_iii_areas.join(", ")}
                    </span>
                  )}
                </div>
                <div className="metric">
                  <span className="metric-label">Confidence</span>
                  <strong className="metric-value">
                    {result.overall_confidence}
                  </strong>
                </div>
                <div className="metric">
                  <span className="metric-label">Human Legal Review</span>
                  <strong
                    className={`metric-value ${
                      result.requires_human_legal_review ? "review-yes" : ""
                    }`}
                  >
                    {result.requires_human_legal_review ? "REQUIRED" : "No"}
                  </strong>
                </div>
              </div>

              {outputTab === "summary" && (
                <div className="summary-content">
                  <div className="rationale">
                    <h3>Role Rationale</h3>
                    <p>{result.role.rationale_summary}</p>
                    <p className="muted">
                      Articles: {result.role.applicable_articles.join(", ") || "—"}
                    </p>
                  </div>

                  <div className="rationale">
                    <h3>Risk Rationale</h3>
                    <p>{result.risk.rationale_summary}</p>
                    <p className="muted">
                      Articles: {result.risk.applicable_articles.join(", ") || "—"}
                    </p>
                  </div>

                  <div className="block">
                    <h3>Recommendations</h3>
                    <ul className="rec-list">
                      {result.recommendations.map((rec, idx) => (
                        <li key={idx}>{rec}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="block">
                    <h3>Reasoning Chain ({result.decision_log.length} steps)</h3>
                    <div className="log-list">
                      {result.decision_log.map((entry, idx) => (
                        <article key={entry.step_id} className="log-entry">
                          <div className="log-head">
                            <strong>
                              Step {idx + 1} — <code>{entry.rule_id}</code>
                            </strong>
                            <span className="muted">
                              {entry.legal_reference} · {entry.confidence}
                            </span>
                          </div>
                          <p>
                            <strong>Question:</strong> {entry.question}
                          </p>
                          <p>
                            <strong>Observed fact:</strong>{" "}
                            {entry.observed_fact}
                          </p>
                          <p>
                            <strong>Conclusion:</strong> {entry.conclusion}
                          </p>
                        </article>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {outputTab === "markdown" && (
                <div className="export-pane">
                  <div className="btn-row">
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => void copyOutput("markdown")}
                    >
                      {copied === "markdown" ? "Copied" : "Copy Markdown"}
                    </button>
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() =>
                        downloadText(
                          "decision_log.md",
                          markdown,
                          "text/markdown;charset=utf-8"
                        )
                      }
                    >
                      Download .md
                    </button>
                  </div>
                  <pre className="code-box">{markdown}</pre>
                </div>
              )}

              {outputTab === "json" && (
                <div className="export-pane">
                  <div className="btn-row">
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => void copyOutput("json")}
                    >
                      {copied === "json" ? "Copied" : "Copy JSON"}
                    </button>
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() =>
                        downloadText(
                          "classification_result.json",
                          JSON.stringify(result, null, 2),
                          "application/json;charset=utf-8"
                        )
                      }
                    >
                      Download .json
                    </button>
                  </div>
                  <pre className="code-box">
                    {JSON.stringify(result, null, 2)}
                  </pre>
                </div>
              )}

              <footer className="disclaimer">{result.disclaimer}</footer>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

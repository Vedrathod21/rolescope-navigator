import React, { useEffect, useState } from "react";
import { Play } from "lucide-react";
import {
  type ClassificationResult,
  type DeploymentContext,
  RISK_LABELS,
  RISK_TEXT_COLORS,
  ROLE_LABELS,
  type SavedDeployment,
} from "../types.js";

interface ScenarioLabViewProps {
  deployments: SavedDeployment[];
  onOpenInClassifier: (ctx: Partial<DeploymentContext>) => void;
}

interface LabScenarioDef {
  id: string;
  category: "Normal" | "Optimistic" | "Stress" | "Failure" | "Worst-Case" | "Future";
  title: string;
  assumption: string;
  mutate: (base: Partial<DeploymentContext>) => Partial<DeploymentContext>;
}

const LAB_SCENARIOS: LabScenarioDef[] = [
  {
    id: "normal",
    category: "Normal",
    title: "Baseline Operating State",
    assumption: "Current recorded deployment facts evaluated as-is without perturbation.",
    mutate: (base) => ({ ...base }),
  },
  {
    id: "optimistic",
    category: "Optimistic",
    title: "Narrow-Task Exit (Art. 6(3))",
    assumption:
      "Assumes narrow procedural task, no significant harm, and zero profiling of natural persons.",
    mutate: (base) => ({
      ...base,
      performs_narrow_procedural_task: true,
      performs_profiling_of_natural_persons: false,
      poses_significant_risk_of_harm: false,
      puts_own_name_or_trademark_on_system: false,
      makes_substantial_modification: false,
    }),
  },
  {
    id: "stress",
    category: "Stress",
    title: "Fine-Tuning & Rebrand Upgrade (Art. 25)",
    assumption:
      "Simulates fine-tuning weights or applying own trademark while remaining in high-risk scope.",
    mutate: (base) => ({
      ...base,
      puts_own_name_or_trademark_on_system: true,
      makes_substantial_modification: true,
      system_remains_or_becomes_high_risk_after_change: true,
    }),
  },
  {
    id: "failure",
    category: "Failure",
    title: "Incomplete & Unknown Evidence",
    assumption:
      "Marks key Art. 25, profiling, and Annex I safety fields as explicitly unknown (never silently false).",
    mutate: (base) => ({
      ...base,
      poses_significant_risk_of_harm: null,
      unknown_fields: Array.from(
        new Set([
          ...(base.unknown_fields ?? []),
          "makes_substantial_modification",
          "performs_profiling_of_natural_persons",
          "product_requires_third_party_conformity",
        ])
      ),
    }),
  },
  {
    id: "worst_case",
    category: "Worst-Case",
    title: "Profiling Override + Contradiction",
    assumption:
      "Introduces profiling alongside a claimed narrow task and personal-use conflict to test escalation.",
    mutate: (base) => ({
      ...base,
      used_for_credit_scoring_or_creditworthiness: true,
      performs_narrow_procedural_task: true,
      performs_profiling_of_natural_persons: true,
      personal_non_professional_use: true,
      makes_available_on_eu_market: true,
    }),
  },
  {
    id: "future",
    category: "Future",
    title: "Regulated Product Integration (Annex I, 2027)",
    assumption:
      "Tests integrating the model as a safety component of a regulated product requiring third-party conformity.",
    mutate: (base) => ({
      ...base,
      is_safety_component_of_product: true,
      product_under_annex_i_legislation: true,
      product_requires_third_party_conformity: true,
    }),
  },
];

interface ScenarioOutcome {
  def: LabScenarioDef;
  context: Partial<DeploymentContext>;
  result: ClassificationResult;
}

export function ScenarioLabView({
  deployments,
  onOpenInClassifier,
}: ScenarioLabViewProps) {
  const [selectedId, setSelectedId] = useState(deployments[0]?.id ?? "");
  const [outcomes, setOutcomes] = useState<ScenarioOutcome[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected =
    deployments.find((d) => d.id === selectedId) ?? deployments[0];

  async function runStressSuite(target: SavedDeployment | undefined) {
    if (!target) return;
    setRunning(true);
    setError(null);
    try {
      const results: ScenarioOutcome[] = [];
      for (const def of LAB_SCENARIOS) {
        const mutated = def.mutate(target.context);
        const res = await fetch("/api/classify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(mutated),
        });
        if (!res.ok) throw new Error(`Simulation step failed (${def.category})`);
        const data = (await res.json()) as { result: ClassificationResult };
        results.push({ def, context: mutated, result: data.result });
      }
      setOutcomes(results);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to run simulation suite."
      );
    } finally {
      setRunning(false);
    }
  }

  useEffect(() => {
    if (selected) {
      void runStressSuite(selected);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              6-Scenario Stress & Simulation Lab
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Executes six deterministic perturbations (Normal, Optimistic,
              Stress, Failure, Worst-Case, Future) through the live server
              classification engine to expose role-upgrade, missing-evidence,
              conflict, and profiling boundary shifts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white max-w-xs"
            >
              {deployments.length === 0 && (
                <option value="">No deployments saved</option>
              )}
              {deployments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.result.system_name || "Untitled"} v{d.version_number} —{" "}
                  {d.result.organisation_name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selected || running}
              onClick={() => void runStressSuite(selected)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              {running ? "Running..." : "Re-Run Suite"}
            </button>
          </div>
        </div>

        {error && (
          <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
            {error}
          </div>
        )}

        {deployments.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            Save at least one deployment in the Classifier or Registry to run
            stress simulations.
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4 whitespace-nowrap">Scenario</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Primary Role</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Risk Tier</th>
                  <th className="py-2.5 px-4 whitespace-nowrap text-right">
                    Conflicts
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap text-right">
                    Missing
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap text-right">
                    Tasks
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Legal Review</th>
                  <th className="py-2.5 px-4 whitespace-nowrap text-right">
                    Inspect
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {outcomes.map(({ def, context, result }) => (
                  <tr key={def.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {def.category} · {def.title}
                      </div>
                      <div className="text-slate-500 mt-0.5 max-w-sm">
                        {def.assumption}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-medium text-slate-900">
                        {ROLE_LABELS[result.role.primary_role]}
                      </span>
                      {result.role.role_upgrade_triggered && (
                        <span className="text-amber-700 ml-1">· Art. 25</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-semibold whitespace-nowrap">
                      <span className={RISK_TEXT_COLORS[result.risk.risk_tier]}>
                        {RISK_LABELS[result.risk.risk_tier]}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                      {result.conflicts.length}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                      {result.missing_facts.length}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                      {result.recommended_tasks.length}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={
                          result.requires_human_legal_review
                            ? "text-amber-700 font-medium"
                            : "text-emerald-700 font-medium"
                        }
                      >
                        {result.requires_human_legal_review
                          ? "Required"
                          : "Standard"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenInClassifier(context)}
                        className="text-slate-700 hover:text-slate-900 underline underline-offset-4"
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

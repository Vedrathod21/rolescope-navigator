import React, { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import {
  type ComparisonResult,
  type DeploymentContext,
  RISK_LABELS,
  RISK_TEXT_COLORS,
  ROLE_LABELS,
  type SavedDeployment,
} from "../types.js";

interface CompareViewProps {
  deployments: SavedDeployment[];
  initialAId?: string;
  initialBId?: string;
  onOpenInClassifier: (context: Partial<DeploymentContext>) => void;
}

export function CompareView({
  deployments,
  initialAId,
  initialBId,
  onOpenInClassifier,
}: CompareViewProps) {
  const defaultA =
    initialAId ||
    deployments.find((d) =>
      (d.context.system_name || "").toLowerCase().includes("supportbot")
    )?.id ||
    deployments[0]?.id ||
    "";
  const defaultB =
    initialBId ||
    deployments.find((d) =>
      (d.context.system_name || "").toLowerCase().includes("creditsense")
    )?.id ||
    deployments[1]?.id ||
    "";

  const [idA, setIdA] = useState(defaultA);
  const [idB, setIdB] = useState(defaultB);
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialAId) setIdA(initialAId);
    if (initialBId) setIdB(initialBId);
  }, [initialAId, initialBId]);

  useEffect(() => {
    const depA = deployments.find((d) => d.id === idA);
    const depB = deployments.find((d) => d.id === idB);
    if (!depA || !depB) {
      setComparison(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch("/api/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deploymentA: depA.context,
        deploymentB: depB.context,
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Comparison failed (${res.status})`);
        return res.json();
      })
      .then((data: ComparisonResult) => {
        if (!cancelled) setComparison(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to compare deployments."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [idA, idB, deployments]);

  if (deployments.length < 2) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
        <h2 className="text-base font-semibold text-slate-900">
          Need at least two deployments to compare
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Save two deployments to the Registry to inspect how role, risk tier,
          and applicable rules shift between contexts.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Compare Deployments Side by Side
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Demonstrate how the exact same underlying model receives a
              different EU AI Act classification per deployment.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-end">
          <label className="md:col-span-5 block">
            <span className="text-xs font-medium text-slate-700">
              Deployment A (Baseline)
            </span>
            <select
              value={idA}
              onChange={(e) => setIdA(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
            >
              {deployments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.result.system_name || "Untitled"} —{" "}
                  {d.result.organisation_name || "Org"} (
                  {ROLE_LABELS[d.result.role.primary_role]} /{" "}
                  {RISK_LABELS[d.result.risk.risk_tier]})
                </option>
              ))}
            </select>
          </label>

          <div className="hidden md:flex md:col-span-1 justify-center pb-2.5 text-slate-400">
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </div>

          <label className="md:col-span-5 block">
            <span className="text-xs font-medium text-slate-700">
              Deployment B (Target)
            </span>
            <select
              value={idB}
              onChange={(e) => setIdB(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
            >
              {deployments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.result.system_name || "Untitled"} —{" "}
                  {d.result.organisation_name || "Org"} (
                  {ROLE_LABELS[d.result.role.primary_role]} /{" "}
                  {RISK_LABELS[d.result.risk.risk_tier]})
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-md px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {loading && (
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="h-5 w-48 bg-slate-100 rounded mb-4" />
          <div className="h-24 bg-slate-50 rounded" />
        </div>
      )}

      {comparison && !loading && (
        <>
          {/* Outcome Delta Strip */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Classification Delta
              </h3>
              <p className="text-xs text-slate-500">
                {comparison.same_model_family
                  ? `Same underlying model family: ${comparison.deployment_a.model_family}`
                  : "Comparing distinct or untagged model families"}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 border border-slate-200 rounded-md divide-y md:divide-y-0 md:divide-x divide-slate-200">
              <div className="p-4">
                <p className="text-xs text-slate-500">Primary Role Shift</p>
                <div className="flex items-center gap-2 mt-1.5 text-sm font-semibold text-slate-900">
                  <span>
                    {ROLE_LABELS[comparison.deployment_a.role.primary_role]}
                  </span>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-slate-400"
                    aria-hidden="true"
                  />
                  <span>
                    {ROLE_LABELS[comparison.deployment_b.role.primary_role]}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {comparison.role_changed
                    ? "Operator role reclassified"
                    : "Unchanged across deployments"}
                </p>
              </div>

              <div className="p-4">
                <p className="text-xs text-slate-500">Risk Tier Shift</p>
                <div className="flex items-center gap-2 mt-1.5 text-sm font-semibold">
                  <span
                    className={
                      RISK_TEXT_COLORS[comparison.deployment_a.risk.risk_tier]
                    }
                  >
                    {RISK_LABELS[comparison.deployment_a.risk.risk_tier]}
                  </span>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-slate-400"
                    aria-hidden="true"
                  />
                  <span
                    className={
                      RISK_TEXT_COLORS[comparison.deployment_b.risk.risk_tier]
                    }
                  >
                    {RISK_LABELS[comparison.deployment_b.risk.risk_tier]}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {comparison.risk_changed
                    ? "Compliance tier changed"
                    : "Same risk tier"}
                </p>
              </div>

              <div className="p-4">
                <p className="text-xs text-slate-500">Added EU AI Act Articles</p>
                <p className="text-sm font-mono font-semibold text-slate-900 mt-1.5">
                  {comparison.added_articles_in_b.length > 0
                    ? comparison.added_articles_in_b.join(" · ")
                    : "None"}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {comparison.legal_review_changed
                    ? "Legal review requirement changed"
                    : "Legal review flag unchanged"}
                </p>
              </div>
            </div>

            {comparison.new_recommendations_in_b.length > 0 && (
              <div className="pt-2">
                <h4 className="text-xs font-semibold text-slate-700 mb-1.5">
                  New Obligations Introduced in Deployment B
                </h4>
                <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
                  {comparison.new_recommendations_in_b.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Rule-by-rule comparison table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Rule-by-Rule Reasoning Diff
              </h3>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    const depA = deployments.find((d) => d.id === idA);
                    if (depA) onOpenInClassifier(depA.context);
                  }}
                  className="text-slate-700 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap"
                >
                  Edit A
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const depB = deployments.find((d) => d.id === idB);
                    if (depB) onOpenInClassifier(depB.context);
                  }}
                  className="text-slate-700 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap"
                >
                  Edit B
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4 whitespace-nowrap">Rule</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                    <th className="py-2.5 px-4">
                      A: {comparison.deployment_a.system_name || "Deployment A"}
                    </th>
                    <th className="py-2.5 px-4">
                      B: {comparison.deployment_b.system_name || "Deployment B"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {comparison.rule_diffs.map((row) => (
                    <tr
                      key={row.rule_id}
                      className={
                        row.status === "same" ? "bg-white" : "bg-amber-50/35"
                      }
                    >
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900">
                          {row.rule_id}
                        </div>
                        <div className="font-mono text-slate-500 mt-0.5">
                          {row.legal_reference}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap font-medium">
                        {row.status === "same" && (
                          <span className="text-slate-500">Same</span>
                        )}
                        {row.status === "changed" && (
                          <span className="text-amber-700">Changed</span>
                        )}
                        {row.status === "only_a" && (
                          <span className="text-slate-700">Only in A</span>
                        )}
                        {row.status === "only_b" && (
                          <span className="text-blue-700">Added in B</span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-slate-700">
                        {row.conclusion_a ?? (
                          <span className="text-slate-400">Not triggered</span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-slate-700">
                        {row.conclusion_b ?? (
                          <span className="text-slate-400">Not triggered</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

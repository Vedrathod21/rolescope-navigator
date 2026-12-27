import React, { useEffect, useMemo, useState } from "react";
import {
  ANNEX_III_LABELS,
  type ClassificationResult,
  type DeploymentContext,
  RISK_BAR_COLORS,
  RISK_LABELS,
  RISK_TEXT_COLORS,
  ROLE_LABELS,
  type SavedDeployment,
} from "../types.js";

interface RiskIntelligenceViewProps {
  deployments: SavedDeployment[];
}

export function RiskIntelligenceView({
  deployments,
}: RiskIntelligenceViewProps) {
  const [baseId, setBaseId] = useState(deployments[0]?.id ?? "");
  const [whatIfRebrand, setWhatIfRebrand] = useState(false);
  const [whatIfFineTune, setWhatIfFineTune] = useState(false);
  const [whatIfProfiling, setWhatIfProfiling] = useState(false);
  const [whatIfCredit, setWhatIfCredit] = useState(false);
  const [simResult, setSimResult] = useState<ClassificationResult | null>(null);

  const baseDep = useMemo(
    () => deployments.find((d) => d.id === baseId) ?? deployments[0],
    [deployments, baseId]
  );

  useEffect(() => {
    if (!baseDep) return;
    setWhatIfRebrand(Boolean(baseDep.context.puts_own_name_or_trademark_on_system));
    setWhatIfFineTune(Boolean(baseDep.context.makes_substantial_modification));
    setWhatIfProfiling(
      Boolean(baseDep.context.performs_profiling_of_natural_persons)
    );
    setWhatIfCredit(
      Boolean(baseDep.context.used_for_credit_scoring_or_creditworthiness)
    );
  }, [baseDep?.id]);

  useEffect(() => {
    if (!baseDep) return;
    const simulated: Partial<DeploymentContext> = {
      ...baseDep.context,
      puts_own_name_or_trademark_on_system: whatIfRebrand,
      makes_substantial_modification: whatIfFineTune,
      performs_profiling_of_natural_persons: whatIfProfiling,
      used_for_credit_scoring_or_creditworthiness: whatIfCredit,
      system_remains_or_becomes_high_risk_after_change:
        whatIfCredit ||
        Boolean(baseDep.context.system_remains_or_becomes_high_risk_after_change),
    };

    let cancelled = false;
    fetch("/api/classify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(simulated),
    })
      .then((res) => res.json())
      .then((data: { result: ClassificationResult }) => {
        if (!cancelled) setSimResult(data.result);
      })
      .catch(() => {
        // leave previous result visible
      });
    return () => {
      cancelled = true;
    };
  }, [baseDep, whatIfRebrand, whatIfFineTune, whatIfProfiling, whatIfCredit]);

  const heatmap = useMemo(() => {
    const tiers = ["prohibited", "high_risk", "limited_risk", "minimal_risk"];
    const roles = ["provider", "deployer", "importer", "distributor"];
    const matrix: Record<string, Record<string, number>> = {};
    for (const r of roles) {
      matrix[r] = {};
      for (const t of tiers) matrix[r][t] = 0;
    }
    for (const d of deployments) {
      const r = d.result.role.primary_role;
      const t = d.result.risk.risk_tier;
      if (matrix[r] && t in matrix[r]) {
        matrix[r][t] += 1;
      }
    }
    return { roles, tiers, matrix };
  }, [deployments]);

  const gapSummary = useMemo(() => {
    let missingPurpose = 0;
    let missingModel = 0;
    let conflicts = 0;
    let missingEvidence = 0;
    for (const d of deployments) {
      if (!(d.context.intended_purpose ?? "").trim()) missingPurpose += 1;
      if (!(d.context.model_family ?? "").trim()) missingModel += 1;
      conflicts += d.result.conflicts?.length ?? 0;
      if ((d.result.evidence_ids?.length ?? 0) === 0) missingEvidence += 1;
    }
    return { missingPurpose, missingModel, conflicts, missingEvidence };
  }, [deployments]);

  const annexCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of deployments) {
      for (const a of d.result.risk.annex_iii_areas) {
        counts[a] = (counts[a] ?? 0) + 1;
      }
    }
    return counts;
  }, [deployments]);

  return (
    <div className="space-y-6">
      {/* Role x Risk Heatmap */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Role × Risk Exposure Heatmap
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Portfolio concentration across operator roles and EU AI Act risk
            tiers.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">Operator Role</th>
                {heatmap.tiers.map((t) => (
                  <th key={t} className="py-2.5 px-4 text-center">
                    {RISK_LABELS[t]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {heatmap.roles.map((r) => (
                <tr key={r}>
                  <td className="py-3 px-4 font-medium text-slate-900">
                    {ROLE_LABELS[r]}
                  </td>
                  {heatmap.tiers.map((t) => {
                    const count = heatmap.matrix[r][t];
                    const intensity =
                      count === 0
                        ? "bg-white text-slate-400"
                        : t === "prohibited"
                        ? "bg-red-100 text-red-900 font-semibold"
                        : t === "high_risk"
                        ? "bg-amber-100 text-amber-900 font-semibold"
                        : t === "limited_risk"
                        ? "bg-blue-50 text-blue-900 font-semibold"
                        : "bg-emerald-50 text-emerald-900 font-semibold";
                    return (
                      <td
                        key={t}
                        className={`py-3 px-4 text-center font-mono tabular-nums border-l border-slate-100 ${intensity}`}
                      >
                        {count}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive What-If Scenario Simulator */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              What-If Reclassification Simulator
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Test how product changes (rebranding, fine-tuning, profiling,
              credit scoring) shift role and risk before shipping.
            </p>
          </div>
          {baseDep && (
            <select
              value={baseDep.id}
              onChange={(e) => setBaseId(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              {deployments.map((d) => (
                <option key={d.id} value={d.id}>
                  Base: {d.result.system_name}
                </option>
              ))}
            </select>
          )}
        </div>

        {baseDep && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 space-y-2 border border-slate-200 rounded-md p-4">
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={whatIfRebrand}
                  onChange={(e) => setWhatIfRebrand(e.target.checked)}
                  className="accent-slate-900"
                />
                Apply own trademark / rebrand (Art. 25(1)(a))
              </label>
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={whatIfFineTune}
                  onChange={(e) => setWhatIfFineTune(e.target.checked)}
                  className="accent-slate-900"
                />
                Fine-tune / substantial modification (Art. 25(1)(b))
              </label>
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={whatIfCredit}
                  onChange={(e) => setWhatIfCredit(e.target.checked)}
                  className="accent-slate-900"
                />
                Use for credit scoring (Annex III #5)
              </label>
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={whatIfProfiling}
                  onChange={(e) => setWhatIfProfiling(e.target.checked)}
                  className="accent-slate-900"
                />
                Perform profiling of natural persons (Art. 6(3) override)
              </label>
            </div>

            {simResult && (
              <div className="lg:col-span-7 border border-slate-200 rounded-md p-4 space-y-3 bg-slate-50">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-[11px] text-slate-500">Baseline → Simulated Role</p>
                    <p className="text-sm font-semibold text-slate-900 mt-1">
                      {ROLE_LABELS[baseDep.result.role.primary_role]} →{" "}
                      {ROLE_LABELS[simResult.role.primary_role]}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Baseline → Simulated Risk</p>
                    <p className="text-sm font-semibold mt-1">
                      <span className={RISK_TEXT_COLORS[baseDep.result.risk.risk_tier]}>
                        {RISK_LABELS[baseDep.result.risk.risk_tier]}
                      </span>{" "}
                      →{" "}
                      <span className={RISK_TEXT_COLORS[simResult.risk.risk_tier]}>
                        {RISK_LABELS[simResult.risk.risk_tier]}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Legal Review</p>
                    <p className="text-sm font-semibold text-slate-900 mt-1">
                      {simResult.requires_human_legal_review
                        ? "Required"
                        : "Not Flagged"}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {simResult.role.rationale_summary} {simResult.risk.rationale_summary}
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Compliance Gaps & Annex III Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Compliance Gap Analysis
          </h2>
          <div className="divide-y divide-slate-200 border-t border-b border-slate-200 text-sm">
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-700">Deployments missing intended purpose</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {gapSummary.missingPurpose}
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-700">Deployments missing model family ID</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {gapSummary.missingModel}
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-700">Unresolved conflicting facts</span>
              <span className="font-mono tabular-nums font-semibold text-amber-700">
                {gapSummary.conflicts}
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-700">Deployments without linked evidence</span>
              <span className="font-mono tabular-nums font-semibold text-amber-700">
                {gapSummary.missingEvidence}
              </span>
            </div>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Annex III Domain Distribution
          </h2>
          <div className="space-y-2.5">
            {Object.entries(ANNEX_III_LABELS).map(([key, label]) => {
              const count = annexCounts[key] ?? 0;
              const pct =
                deployments.length > 0
                  ? Math.round((count / deployments.length) * 100)
                  : 0;
              return (
                <div key={key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700">{label}</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {count}
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-sm overflow-hidden">
                    <div
                      className={`h-full ${RISK_BAR_COLORS.high_risk}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Printer,
  RotateCcw,
} from "lucide-react";
import {
  type BooleanFieldKey,
  type ClassificationResult,
  CONFIDENCE_LABELS,
  type DemoScenario,
  type DeploymentContext,
  FIELD_GROUPS,
  RISK_LABELS,
  RISK_TEXT_COLORS,
  ROLE_LABELS,
  downloadTextFile,
} from "../types.js";

interface ClassifierViewProps {
  scenarios: DemoScenario[];
  activeScenarioId: string;
  context: Partial<DeploymentContext>;
  result: ClassificationResult | null;
  markdown: string;
  loading: boolean;
  error: string | null;
  onSelectScenario: (scenario: DemoScenario) => void;
  onChangeContext: (next: Partial<DeploymentContext>) => void;
  onReset: () => void;
  onClassify: () => void;
  onSaveToRegistry: () => void;
  onOpenCompareWith: () => void;
  onGenerateTasks: () => void;
}

export function ClassifierView({
  scenarios,
  activeScenarioId,
  context,
  result,
  markdown,
  loading,
  error,
  onSelectScenario,
  onChangeContext,
  onReset,
  onClassify,
  onSaveToRegistry,
  onOpenCompareWith,
  onGenerateTasks,
}: ClassifierViewProps) {
  const [activeGroupId, setActiveGroupId] = useState<string>("role");
  const [outputTab, setOutputTab] = useState<"log" | "markdown" | "json">(
    "log"
  );
  const [logFilter, setLogFilter] = useState<
    "all" | "role" | "risk" | "review"
  >("all");
  const [copied, setCopied] = useState<"md" | "json" | null>(null);

  const activeGroup = useMemo(
    () => FIELD_GROUPS.find((g) => g.id === activeGroupId) ?? FIELD_GROUPS[0],
    [activeGroupId]
  );

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const group of FIELD_GROUPS) {
      counts[group.id] = group.fields.filter((f) =>
        Boolean(context[f.key])
      ).length;
    }
    return counts;
  }, [context]);

  const filteredLog = useMemo(() => {
    if (!result) return [];
    if (logFilter === "role") {
      return result.decision_log.filter((e) => e.rule_id.startsWith("R-"));
    }
    if (logFilter === "risk") {
      return result.decision_log.filter((e) => e.rule_id.startsWith("K-"));
    }
    if (logFilter === "review") {
      return result.decision_log.filter(
        (e) =>
          e.confidence === "requires_legal_review" ||
          e.rule_id === "R-03" ||
          e.rule_id === "R-G1" ||
          e.rule_id === "K-04" ||
          e.rule_id === "K-01"
      );
    }
    return result.decision_log;
  }, [result, logFilter]);

  function toggleBool(key: BooleanFieldKey, checked: boolean) {
    onChangeContext({ ...context, [key]: checked });
  }

  async function handleCopy(kind: "md" | "json") {
    const payload =
      kind === "md" ? markdown : JSON.stringify(result, null, 2);
    if (!payload) return;
    await navigator.clipboard.writeText(payload);
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1600);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onClassify();
  }

  return (
    <div className="space-y-6">
      {/* Quick scenario loader strip */}
      <section className="no-print bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Load Benchmark Deployment
          </h2>
          <p className="text-xs text-slate-500">
            Select a preset to populate facts, or enter your own deployment
            below.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {scenarios.map((scenario) => {
            const isActive = activeScenarioId === scenario.id;
            return (
              <button
                key={scenario.id}
                type="button"
                onClick={() => onSelectScenario(scenario)}
                className={`text-left px-3.5 py-2.5 rounded-md border transition-colors ${
                  isActive
                    ? "bg-slate-900 border-slate-900 text-white"
                    : "bg-slate-50 border-slate-200 text-slate-900 hover:border-slate-400"
                }`}
              >
                <div className="text-xs font-semibold truncate">
                  {scenario.name}
                </div>
                <div
                  className={`text-[11px] mt-0.5 truncate ${
                    isActive ? "text-slate-300" : "text-slate-500"
                  }`}
                >
                  {scenario.context.model_family
                    ? `${scenario.context.model_family} · `
                    : ""}
                  {scenario.context.system_name}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main split workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Guided DeploymentContext Builder */}
        <form
          onSubmit={handleSubmit}
          className="no-print lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Deployment Facts
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Classify each deployment independently, even for the same model.
              </p>
            </div>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>

          {/* Identity inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Deployment / System Name
              </span>
              <input
                type="text"
                value={context.system_name ?? ""}
                onChange={(e) =>
                  onChangeContext({ ...context, system_name: e.target.value })
                }
                placeholder="e.g. SupportBot v3"
                className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Underlying Model Family
              </span>
              <input
                type="text"
                value={context.model_family ?? ""}
                onChange={(e) =>
                  onChangeContext({ ...context, model_family: e.target.value })
                }
                placeholder="e.g. Foundation Model X"
                className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Organisation
              </span>
              <input
                type="text"
                value={context.organisation_name ?? ""}
                onChange={(e) =>
                  onChangeContext({
                    ...context,
                    organisation_name: e.target.value,
                  })
                }
                placeholder="e.g. ShopEU BV"
                className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Use Sector
              </span>
              <input
                type="text"
                value={context.use_sector ?? ""}
                onChange={(e) =>
                  onChangeContext({ ...context, use_sector: e.target.value })
                }
                placeholder="e.g. Financial Services"
                className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="text-xs font-medium text-slate-700">
                Intended Purpose
              </span>
              <input
                type="text"
                value={context.intended_purpose ?? ""}
                onChange={(e) =>
                  onChangeContext({
                    ...context,
                    intended_purpose: e.target.value,
                  })
                }
                placeholder="Describe the specific task this deployment performs"
                className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Significant Risk of Harm (Art. 6(3))
              </span>
              <select
                value={
                  context.poses_significant_risk_of_harm === null ||
                  context.poses_significant_risk_of_harm === undefined
                    ? "unknown"
                    : String(context.poses_significant_risk_of_harm)
                }
                onChange={(e) => {
                  const val = e.target.value;
                  onChangeContext({
                    ...context,
                    poses_significant_risk_of_harm:
                      val === "unknown" ? null : val === "true",
                  });
                }}
                className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
              >
                <option value="unknown">Not yet assessed (unknown)</option>
                <option value="false">No significant risk documented</option>
                <option value="true">Significant risk indicated</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                Assessor / Owner
              </span>
              <input
                type="text"
                value={context.assessor ?? ""}
                onChange={(e) =>
                  onChangeContext({ ...context, assessor: e.target.value })
                }
                placeholder="e.g. Legal & AI Governance"
                className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
              />
            </label>
          </div>

          <hr className="border-slate-200" />

          {/* Sectioned Rule Fact Tabs */}
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {FIELD_GROUPS.map((group) => {
                const active = group.id === activeGroup.id;
                const count = groupCounts[group.id] ?? 0;
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => setActiveGroupId(group.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? "bg-slate-900 border-slate-900 text-white"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {group.title.split(" ")[0]}
                    {count > 0 && (
                      <span
                        className={`ml-1.5 font-mono tabular-nums ${
                          active ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        ({count})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-1">
              <div className="flex items-baseline justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  {activeGroup.title}
                </h3>
                <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
                  {activeGroup.articleRef}
                </span>
              </div>
              <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
                {activeGroup.fields.map((field) => {
                  const checked = Boolean(context[field.key]);
                  return (
                    <label
                      key={field.key}
                      className="flex items-start gap-3 py-2.5 cursor-pointer hover:bg-slate-50 px-1 transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => toggleBool(field.key, e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-slate-900 shrink-0"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-slate-900">
                          {field.label}
                        </span>
                        <span className="block text-xs text-slate-500 mt-0.5">
                          {field.hint}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">
              Evidence Notes for Decision Log
            </span>
            <textarea
              rows={2}
              value={context.notes ?? ""}
              onChange={(e) =>
                onChangeContext({ ...context, notes: e.target.value })
              }
              placeholder="Reference vendor docs, fine-tuning records, or legal memos"
              className="mt-1 w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {loading ? "Evaluating Rules..." : "Run Classification"}
            </button>
            <button
              type="button"
              disabled={!result}
              onClick={onSaveToRegistry}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
              Save Record
            </button>
          </div>
        </form>

        {/* Right: Defensible Classification Output */}
        <section className="print-full lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500">
                {result?.organisation_name || "Organisation not specified"}
                {result?.model_family ? ` · ${result.model_family}` : ""}
              </p>
              <h2 className="text-xl font-semibold text-slate-900 mt-0.5">
                {result?.system_name || "Classification Assessment"}
              </h2>
            </div>
            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenCompareWith}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Compare Deployment
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                disabled={!result}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Print Brief
              </button>
            </div>
          </div>

          {error && (
            <div className="border border-red-200 bg-red-50 text-red-800 rounded-md px-4 py-3 text-sm">
              {error}
            </div>
          )}

          {!result && !error && (
            <div className="py-12 text-center">
              <p className="text-sm text-slate-600">
                Supply deployment facts and run classification to generate a
                defensible decision log.
              </p>
            </div>
          )}

          {result && (
            <>
              {/* 4-column classification verdict row (flat hairline grid) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 rounded-md divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <div className="p-3.5">
                  <p className="text-[11px] font-medium text-slate-500">
                    Primary Role
                  </p>
                  <p className="text-sm font-semibold text-slate-900 mt-1">
                    {ROLE_LABELS[result.role.primary_role] ??
                      result.role.primary_role}
                  </p>
                  {result.role.role_upgrade_triggered && (
                    <p className="text-[11px] text-amber-700 mt-0.5 font-medium">
                      Art. 25 upgrade
                    </p>
                  )}
                </div>

                <div className="p-3.5">
                  <p className="text-[11px] font-medium text-slate-500">
                    Risk Tier
                  </p>
                  <p
                    className={`text-sm font-semibold mt-1 ${
                      RISK_TEXT_COLORS[result.risk.risk_tier] ??
                      "text-slate-900"
                    }`}
                  >
                    {RISK_LABELS[result.risk.risk_tier] ??
                      result.risk.risk_tier}
                  </p>
                  {result.risk.profiling_override && (
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Profiling override
                    </p>
                  )}
                </div>

                <div className="p-3.5">
                  <p className="text-[11px] font-medium text-slate-500">
                    Confidence
                  </p>
                  <p className="text-sm font-semibold text-slate-900 mt-1">
                    {CONFIDENCE_LABELS[result.overall_confidence] ??
                      result.overall_confidence}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                    {result.decision_log.length} rules evaluated
                  </p>
                </div>

                <div className="p-3.5">
                  <p className="text-[11px] font-medium text-slate-500">
                    Legal Review
                  </p>
                  <p
                    className={`text-sm font-semibold mt-1 ${
                      result.requires_human_legal_review
                        ? "text-amber-700"
                        : "text-emerald-700"
                    }`}
                  >
                    {result.requires_human_legal_review
                      ? "Required"
                      : "Not Flagged"}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5 truncate">
                    ID {result.result_id.slice(0, 8)}
                  </p>
                </div>
              </div>

              {/* Rationale & Applicable Articles */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-1.5">
                    Role Determination
                  </h3>
                  <p className="text-slate-800 leading-relaxed">
                    {result.role.rationale_summary}
                  </p>
                  <p className="text-xs font-mono text-slate-500 mt-2">
                    {result.role.applicable_articles.join(" · ") ||
                      "No specific article triggered"}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 mb-1.5">
                    Risk Determination
                  </h3>
                  <p className="text-slate-800 leading-relaxed">
                    {result.risk.rationale_summary}
                  </p>
                  <p className="text-xs font-mono text-slate-500 mt-2">
                    {result.risk.applicable_articles.join(" · ") ||
                      "Default minimal risk"}
                  </p>
                </div>
              </div>

              {/* Conflicting Facts Alert */}
              {result.conflicts && result.conflicts.length > 0 && (
                <div className="border border-red-200 bg-red-50/70 rounded-md p-4 space-y-2">
                  <h3 className="text-sm font-semibold text-red-900">
                    Conflicting Facts Detected (
                    <span className="tabular-nums">
                      {result.conflicts.length}
                    </span>
                    )
                  </h3>
                  <div className="divide-y divide-red-200/70">
                    {result.conflicts.map((conflict) => (
                      <div key={conflict.id} className="py-2 first:pt-0 last:pb-0">
                        <p className="text-xs font-semibold text-slate-900">
                          {conflict.id} · {conflict.title} ({conflict.severity})
                        </p>
                        <p className="text-xs text-slate-700 mt-0.5">
                          {conflict.description}
                        </p>
                        <p className="text-xs text-red-800 mt-0.5">
                          Action: {conflict.resolution_hint}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Missing Facts Alert */}
              {result.missing_facts && result.missing_facts.length > 0 && (
                <div className="border border-slate-300 bg-slate-50 rounded-md p-4 space-y-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Missing or Unknown Information (
                    <span className="tabular-nums">
                      {result.missing_facts.length}
                    </span>
                    )
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {result.missing_facts.map((item) => (
                      <li key={item.field}>
                        <span className="font-semibold text-slate-900">
                          {item.label}
                        </span>{" "}
                        <span className="font-mono text-slate-500">
                          ({item.article} · {item.impact})
                        </span>{" "}
                        — {item.why_needed}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Surfaced Gray Zones */}
              {result.gray_zones_flagged.length > 0 && (
                <div className="border border-amber-200 bg-amber-50/60 rounded-md p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-amber-900">
                    <AlertTriangle
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-semibold">
                      Gray Zones & Reclassification Boundaries (
                      <span className="tabular-nums">
                        {result.gray_zones_flagged.length}
                      </span>
                      )
                    </h3>
                  </div>
                  <div className="divide-y divide-amber-200/70">
                    {result.gray_zones_flagged.map((gz) => (
                      <div key={gz.code} className="py-2 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
                          <span className="font-semibold text-slate-900">
                            {gz.title}
                          </span>
                          <span className="font-mono text-amber-800">
                            {gz.article}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                          {gz.guidance}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Obligations / Recommendations */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Required Actions & Obligations
                  </h3>
                  <button
                    type="button"
                    onClick={onGenerateTasks}
                    className="no-print text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap"
                  >
                    Create tasks in Action Center
                  </button>
                </div>
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5 leading-relaxed">
                  {result.recommendations.map((rec, idx) => (
                    <li key={idx}>{rec}</li>
                  ))}
                </ul>
              </div>

              {/* Output Mode Switcher */}
              <div className="space-y-4">
                <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                  <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                    <button
                      type="button"
                      onClick={() => setOutputTab("log")}
                      className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        outputTab === "log"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Decision Log
                    </button>
                    <button
                      type="button"
                      onClick={() => setOutputTab("markdown")}
                      className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        outputTab === "markdown"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Audit Markdown
                    </button>
                    <button
                      type="button"
                      onClick={() => setOutputTab("json")}
                      className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        outputTab === "json"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      JSON Record
                    </button>
                  </div>

                  {outputTab === "log" && (
                    <div className="flex items-center gap-2 text-xs">
                      {(["all", "role", "risk", "review"] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setLogFilter(f)}
                          className={`pb-0.5 transition-colors capitalize whitespace-nowrap ${
                            logFilter === f
                              ? "text-slate-900 font-semibold border-b-2 border-slate-900"
                              : "text-slate-500 hover:text-slate-900"
                          }`}
                        >
                          {f === "review" ? "Key Triggers" : f}
                        </button>
                      ))}
                    </div>
                  )}

                  {outputTab !== "log" && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy(
                            outputTab === "markdown" ? "md" : "json"
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
                      >
                        {copied ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {copied ? "Copied" : "Copy"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const slug = (result.system_name || "deployment")
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, "-");
                          if (outputTab === "markdown") {
                            downloadTextFile(
                              `${slug}-decision-log.md`,
                              markdown,
                              "text/markdown;charset=utf-8"
                            );
                          } else {
                            downloadTextFile(
                              `${slug}-classification.json`,
                              JSON.stringify(result, null, 2),
                              "application/json;charset=utf-8"
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        Export
                      </button>
                    </div>
                  )}
                </div>

                {outputTab === "log" && (
                  <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                    {filteredLog.length === 0 ? (
                      <p className="py-6 text-sm text-slate-500 text-center">
                        No rules match the selected filter.
                      </p>
                    ) : (
                      filteredLog.map((entry, idx) => (
                        <article key={entry.step_id} className="py-3.5 space-y-1.5">
                          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                            <div className="flex items-baseline gap-2">
                              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                {String(idx + 1).padStart(2, "0")}.{" "}
                                {entry.rule_id}
                              </span>
                              <span className="text-slate-500">·</span>
                              <span className="font-mono text-slate-600">
                                {entry.legal_reference}
                              </span>
                            </div>
                            <span
                              className={`font-medium ${
                                entry.confidence === "requires_legal_review"
                                  ? "text-amber-700"
                                  : "text-slate-500"
                              }`}
                            >
                              {CONFIDENCE_LABELS[entry.confidence] ??
                                entry.confidence}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-slate-900">
                            {entry.question}
                          </p>
                          <p className="text-xs font-mono text-slate-600 break-words">
                            Fact: {entry.observed_fact}
                          </p>
                          <p className="text-sm text-slate-700 leading-relaxed">
                            {entry.conclusion}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500">
                            State: {entry.fact_state || "confirmed"} · Rule v
                            {entry.rule_version || result.rule_version || "2.0.0"}
                            {entry.depends_on && entry.depends_on.length > 0
                              ? ` · Depends on ${entry.depends_on.join(", ")}`
                              : ""}
                          </p>
                        </article>
                      ))
                    )}
                  </div>
                )}

                {outputTab === "markdown" && (
                  <pre className="p-4 bg-slate-950 text-slate-100 rounded-md text-xs font-mono leading-relaxed overflow-x-auto max-h-[520px] whitespace-pre-wrap break-words">
                    {markdown}
                  </pre>
                )}

                {outputTab === "json" && (
                  <pre className="p-4 bg-slate-950 text-slate-100 rounded-md text-xs font-mono leading-relaxed overflow-x-auto max-h-[520px] whitespace-pre-wrap break-words">
                    {JSON.stringify(result, null, 2)}
                  </pre>
                )}
              </div>

              <footer className="pt-4 border-t border-slate-200 text-xs text-slate-500 leading-relaxed">
                {result.disclaimer}
              </footer>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

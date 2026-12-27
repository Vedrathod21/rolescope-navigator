import React, { useMemo, useState } from "react";
import { Download, Search, Trash2 } from "lucide-react";
import {
  CONFIDENCE_LABELS,
  RISK_LABELS,
  RISK_TEXT_COLORS,
  ROLE_LABELS,
  type SavedDeployment,
  downloadTextFile,
  formatShortDate,
} from "../types.js";

interface RegistryViewProps {
  deployments: SavedDeployment[];
  onOpenDeployment: (dep: SavedDeployment) => void;
  onCompareWithFirst: (dep: SavedDeployment) => void;
  onComparePair: (idA: string, idB: string) => void;
  onDeleteDeployment: (id: string) => void;
  onNewAssessment: () => void;
}

export function RegistryView({
  deployments,
  onOpenDeployment,
  onCompareWithFirst,
  onComparePair,
  onDeleteDeployment,
  onNewAssessment,
}: RegistryViewProps) {
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<string>("all");
  const [reviewOnly, setReviewOnly] = useState(false);
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);
  const [sortKey, setSortKey] = useState<"name" | "role" | "risk" | "date">("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  function toggleSort(key: "name" | "role" | "risk" | "date") {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(1);
  }

  function toggleCompareSelect(id: string) {
    setSelectedForCompare((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = deployments.filter((dep) => {
      if (riskFilter !== "all" && dep.result.risk.risk_tier !== riskFilter) {
        return false;
      }
      if (reviewOnly && !dep.result.requires_human_legal_review) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        dep.result.system_name,
        dep.result.organisation_name,
        dep.result.model_family,
        dep.result.role.primary_role,
        dep.result.risk.risk_tier,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    const riskRank: Record<string, number> = {
      prohibited: 4,
      high_risk: 3,
      limited_risk: 2,
      minimal_risk: 1,
      unclassified: 0,
    };
    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") {
        cmp = (a.result.system_name || "").localeCompare(b.result.system_name || "");
      } else if (sortKey === "role") {
        cmp = a.result.role.primary_role.localeCompare(b.result.role.primary_role);
      } else if (sortKey === "risk") {
        cmp = (riskRank[a.result.risk.risk_tier] ?? 0) - (riskRank[b.result.risk.risk_tier] ?? 0);
      } else {
        cmp = a.saved_at.localeCompare(b.saved_at);
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [deployments, query, riskFilter, reviewOnly, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const counts = useMemo(() => {
    return {
      total: deployments.length,
      highRisk: deployments.filter(
        (d) =>
          d.result.risk.risk_tier === "high_risk" ||
          d.result.risk.risk_tier === "prohibited"
      ).length,
      review: deployments.filter((d) => d.result.requires_human_legal_review)
        .length,
      upgrades: deployments.filter((d) => d.result.role.role_upgrade_triggered)
        .length,
    };
  }, [deployments]);

  return (
    <div className="space-y-5">
      {/* Compact registry metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <p className="text-xs text-slate-500">Tracked Deployments</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {counts.total}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">High-Risk or Prohibited</p>
          <p className="text-2xl font-semibold text-amber-700 font-mono tabular-nums mt-1">
            {counts.highRisk}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">Art. 25 Role Upgrades</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {counts.upgrades}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">Pending Legal Review</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {counts.review}
          </p>
        </div>
      </div>

      {/* Filters & table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search system, model family, or org..."
              className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {[
                ["all", "All"],
                ["prohibited", "Prohibited"],
                ["high_risk", "High-Risk"],
                ["limited_risk", "Limited"],
                ["minimal_risk", "Minimal"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRiskFilter(value)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    riskFilter === value
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap px-2">
              <input
                type="checkbox"
                checked={reviewOnly}
                onChange={(e) => setReviewOnly(e.target.checked)}
                className="accent-slate-900"
              />
              Review required
            </label>

            {selectedForCompare.length === 2 && (
              <button
                type="button"
                onClick={() => onComparePair(selectedForCompare[0], selectedForCompare[1])}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Compare Selected (2)
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  "rolescope-registry.json",
                  JSON.stringify(deployments, null, 2),
                  "application/json;charset=utf-8"
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export JSON
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm font-medium text-slate-900">
              No deployments match your filters
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Clear the search query or create a new deployment assessment.
            </p>
            <button
              type="button"
              onClick={onNewAssessment}
              className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
            >
              New Assessment
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-3 w-8" aria-label="Select to compare" />
                  <th className="py-2.5 px-4 whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort("name")} className="hover:text-slate-900">
                      Deployment {sortKey === "name" ? (sortDir === "asc" ? "↑" : "↓") : ""}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Model Family</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort("role")} className="hover:text-slate-900">
                      Role {sortKey === "role" ? (sortDir === "asc" ? "↑" : "↓") : ""}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap">
                    <button type="button" onClick={() => toggleSort("risk")} className="hover:text-slate-900">
                      Risk Tier {sortKey === "risk" ? (sortDir === "asc" ? "↑" : "↓") : ""}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Review</th>
                  <th className="py-2.5 px-4 whitespace-nowrap text-right">
                    <button type="button" onClick={() => toggleSort("date")} className="hover:text-slate-900">
                      Recorded {sortKey === "date" ? (sortDir === "asc" ? "↑" : "↓") : ""}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {paginated.map((dep) => {
                  const isPicked = selectedForCompare.includes(dep.id);
                  return (
                  <tr key={dep.id} className={isPicked ? "bg-slate-50" : "hover:bg-slate-50"}>
                    <td className="py-3 px-3">
                      <input
                        type="checkbox"
                        checked={isPicked}
                        aria-label={`Select ${dep.result.system_name || "deployment"} v${dep.version_number} for comparison`}
                        onChange={() => toggleCompareSelect(dep.id)}
                        className="accent-slate-900"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenDeployment(dep)}
                        className="font-semibold text-slate-900 hover:underline text-left"
                      >
                        {dep.result.system_name || "Untitled deployment"}
                        <span className="ml-1.5 text-xs font-mono font-normal text-slate-400">
                          v{dep.version_number}
                        </span>
                      </button>
                      <div className="text-xs text-slate-500">
                        {dep.result.organisation_name || "Organisation"}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {dep.result.model_family || "—"}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span className="font-medium text-slate-900">
                        {ROLE_LABELS[dep.result.role.primary_role]}
                      </span>
                      {dep.result.role.role_upgrade_triggered && (
                        <span className="text-amber-700 ml-1.5">· Art. 25</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={RISK_TEXT_COLORS[dep.result.risk.risk_tier]}
                      >
                        {RISK_LABELS[dep.result.risk.risk_tier]}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          dep.result.requires_human_legal_review
                            ? "text-amber-700 font-medium"
                            : "text-slate-500"
                        }
                      >
                        {dep.result.requires_human_legal_review
                          ? "Required"
                          : CONFIDENCE_LABELS[dep.result.overall_confidence]}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 text-right whitespace-nowrap">
                      {formatShortDate(dep.saved_at)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => onCompareWithFirst(dep)}
                          className="text-slate-700 hover:text-slate-900 underline underline-offset-4"
                        >
                          Compare
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadTextFile(
                              `${(dep.result.system_name || "deployment")
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, "-")}-decision-log.md`,
                              dep.markdown,
                              "text/markdown;charset=utf-8"
                            )
                          }
                          className="text-slate-700 hover:text-slate-900 underline underline-offset-4"
                        >
                          .md
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${dep.result.system_name}`}
                          onClick={() => onDeleteDeployment(dep.id)}
                          className="text-slate-400 hover:text-red-700 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <div className="flex items-center gap-2 font-mono tabular-nums">
                <span>
                  Showing {(safePage - 1) * pageSize + 1}–
                  {Math.min(safePage * pageSize, filtered.length)} of{" "}
                  {filtered.length}
                </span>
                <select
                  aria-label="Rows per page"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 border border-slate-300 rounded bg-white hover:bg-slate-50 disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="font-mono tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1 border border-slate-300 rounded bg-white hover:bg-slate-50 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

import React, { useMemo } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import {
  ANNEX_III_LABELS,
  type ComplianceTask,
  type EvidenceItem,
  RISK_BAR_COLORS,
  RISK_LABELS,
  RISK_TEXT_COLORS,
  ROLE_LABELS,
  type SavedDeployment,
} from "../types.js";
import { DynastyEmblem } from "./DynastyEmblem.js";

interface DashboardViewProps {
  deployments: SavedDeployment[];
  tasks: ComplianceTask[];
  evidence: EvidenceItem[];
  onNavigate: (
    tab:
      | "wizard"
      | "classify"
      | "compare"
      | "risk"
      | "scenarios"
      | "graph"
      | "evidence"
      | "actions"
      | "registry"
      | "audit"
      | "legal"
      | "reports"
  ) => void;
  onOpenDeployment: (dep: SavedDeployment) => void;
}

export function DashboardView({
  deployments,
  tasks,
  evidence,
  onNavigate,
  onOpenDeployment,
}: DashboardViewProps) {
  const stats = useMemo(() => {
    const byTier: Record<string, number> = {
      prohibited: 0,
      high_risk: 0,
      limited_risk: 0,
      minimal_risk: 0,
    };
    const byRole: Record<string, number> = {};
    const byAnnexIII: Record<string, number> = {};
    let reviewRequired = 0;
    let openConflicts = 0;
    let art25Upgrades = 0;

    for (const d of deployments) {
      const tier = d.result.risk.risk_tier;
      if (tier in byTier) byTier[tier] += 1;
      const role = d.result.role.primary_role;
      byRole[role] = (byRole[role] ?? 0) + 1;
      for (const area of d.result.risk.annex_iii_areas) {
        byAnnexIII[area] = (byAnnexIII[area] ?? 0) + 1;
      }
      if (d.result.requires_human_legal_review) reviewRequired += 1;
      openConflicts += d.result.conflicts?.length ?? 0;
      if (d.result.role.role_upgrade_triggered) art25Upgrades += 1;
    }

    const openTasks = tasks.filter((t) => t.status !== "done").length;
    const verifiedEvidence = evidence.filter(
      (e) => e.status === "verified"
    ).length;

    return {
      total: deployments.length,
      byTier,
      byRole,
      byAnnexIII,
      reviewRequired,
      openConflicts,
      art25Upgrades,
      openTasks,
      verifiedEvidence,
    };
  }, [deployments, tasks, evidence]);

  const reviewQueue = useMemo(
    () =>
      deployments
        .filter((d) => d.result.requires_human_legal_review)
        .slice(0, 5),
    [deployments]
  );

  const totalForBars = Math.max(stats.total, 1);

  return (
    <div className="space-y-8">
      {/* 01 · THE ENTRANCE — Signature Cloud Dynasty Hero */}
      <section className="cd-glass relative overflow-hidden p-8 sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full opacity-25"
          style={{
            background:
              "radial-gradient(circle, rgba(200,169,107,0.28) 0%, rgba(49,93,145,0.18) 45%, transparent 72%)",
          }}
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="space-y-4 max-w-3xl">
            <div className="flex items-center gap-3">
              <DynastyEmblem size={42} />
              <div className="space-y-0.5">
                <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#C8A96B]">
                  01 · Cloud Dynasty · Founding Philosophy
                </p>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#AAB7C8]">
                  ROLESCOPE NAVIGATOR · Regulation (EU) 2024/1689
                </p>
              </div>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#F4F3EF] leading-[1.08] tracking-tight">
              We were never made to fit the sky.
              <span className="block italic text-[#D9E0E8] font-normal mt-1">
                We were made to redefine infinity.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-[#AAB7C8] leading-relaxed max-w-2xl">
              Sovereign, deployment-level EU AI Act role and risk classification.
              Every decision backed by deterministic legal rules, verifiable
              evidence vaults, and a tamper-evident SHA-256 governance ledger.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate("wizard")}
              className="cd-btn-gold px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] rounded-md whitespace-nowrap"
            >
              Start Assessment
            </button>
            <button
              type="button"
              onClick={() => onNavigate("compare")}
              className="cd-btn-metallic px-5 py-2.5 text-xs font-medium uppercase tracking-[0.14em] rounded-md whitespace-nowrap"
            >
              Compare Deployments
            </button>
          </div>
        </div>
      </section>

      {/* 02 · THE IDENTITY — Governance Telemetry */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <span className="font-display text-2xl text-[#C8A96B] tabular-nums">
              02
            </span>
            <h2 className="font-display text-2xl font-medium text-[#F4F3EF]">
              Governance Overview
            </h2>
          </div>
          <p className="hidden sm:block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929CAB]">
            Eternal · Celestial · Sovereign · Intelligent
          </p>
        </div>

        <div className="cd-glass grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#252F3D] overflow-hidden">
          <div className="p-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#929CAB]">
              Classified Deployments
            </p>
            <p className="font-display text-4xl font-medium text-[#F4F3EF] tabular-nums mt-2">
              {stats.total}
            </p>
            <p className="text-xs text-[#AAB7C8] mt-1.5">
              {stats.art25Upgrades} Art. 25 role upgrade(s)
            </p>
          </div>
          <div className="p-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#929CAB]">
              Legal Review Required
            </p>
            <p className="font-display text-4xl font-medium text-[#E4C78B] tabular-nums mt-2">
              {stats.reviewRequired}
            </p>
            <p className="text-xs text-[#AAB7C8] mt-1.5">
              {stats.openConflicts} fact conflict(s) open
            </p>
          </div>
          <div className="p-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#929CAB]">
              Open Compliance Actions
            </p>
            <p className="font-display text-4xl font-medium text-[#F4F3EF] tabular-nums mt-2">
              {stats.openTasks}
            </p>
            <button
              type="button"
              onClick={() => onNavigate("actions")}
              className="text-xs text-[#C8A96B] hover:text-[#F4F3EF] underline underline-offset-4 mt-1.5"
            >
              Open Action Center
            </button>
          </div>
          <div className="p-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#929CAB]">
              Verified Evidence Records
            </p>
            <p className="font-display text-4xl font-medium text-[#F4F3EF] tabular-nums mt-2">
              {stats.verifiedEvidence}
              <span className="font-mono text-base font-normal text-[#929CAB]">
                {" "}
                / {evidence.length}
              </span>
            </p>
            <button
              type="button"
              onClick={() => onNavigate("evidence")}
              className="text-xs text-[#C8A96B] hover:text-[#F4F3EF] underline underline-offset-4 mt-1.5"
            >
              Manage Evidence Vault
            </button>
          </div>
        </div>
      </section>

      {/* Distribution & Role Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="cd-glass lg:col-span-7 p-6 space-y-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-medium text-[#F4F3EF]">
              Risk Tier Distribution
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("risk")}
              className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#C8A96B] hover:text-[#F4F3EF] whitespace-nowrap"
            >
              Risk Intelligence
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-4">
            {(
              ["prohibited", "high_risk", "limited_risk", "minimal_risk"] as const
            ).map((tier) => {
              const count = stats.byTier[tier] ?? 0;
              const pct = Math.round((count / totalForBars) * 100);
              return (
                <div key={tier} className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span
                      className={`font-semibold ${RISK_TEXT_COLORS[tier]}`}
                    >
                      {RISK_LABELS[tier]}
                    </span>
                    <span className="font-mono tabular-nums text-[#AAB7C8]">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[#141F33] rounded-sm overflow-hidden">
                    <div
                      className={`h-full transition-all ${RISK_BAR_COLORS[tier]}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="cd-glass lg:col-span-5 p-6 space-y-4">
          <h2 className="font-display text-xl font-medium text-[#F4F3EF]">
            Operator Role Allocation
          </h2>
          {Object.keys(stats.byRole).length === 0 ? (
            <p className="text-sm text-[#929CAB]">No deployments recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#252F3D] border-t border-b border-[#252F3D]">
              {Object.entries(stats.byRole)
                .sort((a, b) => b[1] - a[1])
                .map(([role, count]) => (
                  <div
                    key={role}
                    className="py-3 flex items-center justify-between text-sm"
                  >
                    <span className="text-[#D9E0E8] font-medium">
                      {ROLE_LABELS[role] ?? role}
                    </span>
                    <span className="font-mono tabular-nums text-[#C8A96B]">
                      {count}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </section>
      </div>

      {/* Review Queue & Annex III */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="cd-glass lg:col-span-7 overflow-hidden">
          <div className="px-6 py-4 border-b border-[#252F3D] flex items-center justify-between">
            <h2 className="font-display text-xl font-medium text-[#F4F3EF]">
              Pending Legal Review Queue
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("registry")}
              className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#C8A96B] hover:text-[#F4F3EF] underline underline-offset-4"
            >
              View Registry
            </button>
          </div>
          {reviewQueue.length === 0 ? (
            <p className="p-6 text-sm text-[#929CAB]">
              No deployments currently flagged for legal review.
            </p>
          ) : (
            <div className="divide-y divide-[#252F3D]">
              {reviewQueue.map((dep) => (
                <div
                  key={dep.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenDeployment(dep)}
                      className="text-sm font-semibold text-[#F4F3EF] hover:text-[#C8A96B] truncate block text-left"
                    >
                      {dep.result.system_name || "Untitled deployment"}
                    </button>
                    <p className="text-xs text-[#929CAB] truncate mt-0.5">
                      {dep.result.organisation_name} ·{" "}
                      {ROLE_LABELS[dep.result.role.primary_role]} ·{" "}
                      <span
                        className={RISK_TEXT_COLORS[dep.result.risk.risk_tier]}
                      >
                        {RISK_LABELS[dep.result.risk.risk_tier]}
                      </span>
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#C8A96B] whitespace-nowrap shrink-0">
                    {dep.result.role.role_upgrade_triggered
                      ? "Art. 25"
                      : dep.result.risk.risk_tier === "prohibited"
                        ? "Art. 5"
                        : dep.result.risk.profiling_override
                          ? "Profiling"
                          : "Review"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="cd-glass lg:col-span-5 p-6 space-y-4">
          <h2 className="font-display text-xl font-medium text-[#F4F3EF]">
            Annex III High-Risk Exposure
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {Object.entries(ANNEX_III_LABELS).map(([key, label]) => {
              const count = stats.byAnnexIII[key] ?? 0;
              return (
                <div
                  key={key}
                  className={`px-3 py-2.5 border rounded-md flex items-center justify-between text-xs ${
                    count > 0
                      ? "border-[#C8A96B]/45 bg-[#C8A96B]/10 text-[#F4F3EF]"
                      : "border-[#252F3D] bg-[#080F1D]/60 text-[#929CAB]"
                  }`}
                >
                  <span className="truncate pr-2">{label}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* 05 · THE LIGHT REALM — Signature Eternal Ivory Contrast Section */}
      <section className="cd-light-realm p-8 sm:p-12">
        <div className="max-w-3xl space-y-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#315D91]">
            A Different Dimension · 05 · The Light Realm
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#030509] leading-tight">
            Not everything extraordinary lives in darkness.
            <span className="block italic font-normal text-[#1E293B]">
              Some things are born in light.
            </span>
          </h2>
          <p className="text-sm sm:text-base text-[#334155] leading-relaxed max-w-xl">
            A space dedicated to clarity, regulatory transparency, and the
            defensible architecture of every AI deployment across your empire.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate("graph")}
              className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.18em] text-[#030509] border-b border-[#030509] pb-1 hover:text-[#315D91] hover:border-[#315D91] transition-colors"
            >
              Discover the Vision
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* 03 · THE EMPIRE — Connected Governance Divisions */}
      <section className="space-y-4">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-2xl text-[#C8A96B] tabular-nums">
            03
          </span>
          <h2 className="font-display text-2xl font-medium text-[#F4F3EF]">
            The Ecosystem
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              {
                num: "01",
                title: "Expert Classifier",
                desc: "Deterministic EU AI Act engine evaluating provider, deployer, importer, and Art. 25 role upgrades.",
                tab: "classify" as const,
              },
              {
                num: "02",
                title: "Stress & Simulation Lab",
                desc: "Compare six canonical scenarios side-by-side to eliminate gray-zone ambiguity before launch.",
                tab: "scenarios" as const,
              },
              {
                num: "03",
                title: "Evidence & Audit Ledger",
                desc: "AES-256-GCM encrypted evidence vault paired with a SHA-256 hash-chained decision log.",
                tab: "audit" as const,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.num}
              type="button"
              onClick={() => onNavigate(item.tab)}
              className="cd-glass p-6 text-left hover:border-[#C8A96B]/60 transition-colors group"
            >
              <span className="font-mono text-[10px] tracking-[0.22em] text-[#C8A96B]">
                {item.num}
              </span>
              <h3 className="font-display text-xl font-medium text-[#F4F3EF] mt-2 group-hover:text-[#C8A96B] transition-colors">
                {item.title}
              </h3>
              <p className="text-xs text-[#929CAB] leading-relaxed mt-2">
                {item.desc}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

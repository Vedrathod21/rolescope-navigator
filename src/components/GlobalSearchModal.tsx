import React, { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type {
  AuditRecord,
  ComplianceTask,
  EvidenceItem,
  LegalProvision,
  SavedDeployment,
} from "../types.js";

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  deployments: SavedDeployment[];
  evidence: EvidenceItem[];
  tasks: ComplianceTask[];
  onOpenDeployment: (dep: SavedDeployment) => void;
  onNavigateTab: (
    tab:
      | "evidence"
      | "actions"
      | "legal"
      | "audit"
      | "registry"
  ) => void;
}

export function GlobalSearchModal({
  open,
  onClose,
  deployments,
  evidence,
  tasks,
  onOpenDeployment,
  onNavigateTab,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState("");
  const [legal, setLegal] = useState<LegalProvision[]>([]);
  const [audit, setAudit] = useState<AuditRecord[]>([]);

  useEffect(() => {
    if (!open) return;
    fetch("/api/legal/articles")
      .then((r) => r.json())
      .then((d: { provisions?: LegalProvision[] }) => setLegal(d.provisions ?? []))
      .catch(() => setLegal([]));
    fetch("/api/audit?limit=40")
      .then((r) => r.json())
      .then((d: { records?: AuditRecord[] }) => setAudit(d.records ?? []))
      .catch(() => setAudit([]));
  }, [open]);

  const q = query.trim().toLowerCase();

  const matches = useMemo(() => {
    const depMatches = deployments.filter((d) =>
      !q
        ? true
        : `${d.result.system_name} ${d.result.organisation_name} ${d.result.role.primary_role} ${d.result.risk.risk_tier}`
            .toLowerCase()
            .includes(q)
    ).slice(0, 5);

    const evMatches = evidence.filter((e) =>
      !q
        ? true
        : `${e.title} ${e.deployment_name} ${e.filename} ${e.category}`
            .toLowerCase()
            .includes(q)
    ).slice(0, 4);

    const taskMatches = tasks.filter((t) =>
      !q
        ? true
        : `${t.title} ${t.deployment_name} ${t.article} ${t.assignee}`
            .toLowerCase()
            .includes(q)
    ).slice(0, 4);

    const legalMatches = legal.filter((p) =>
      !q
        ? true
        : `${p.reference} ${p.title} ${p.summary}`
            .toLowerCase()
            .includes(q)
    ).slice(0, 4);

    const auditMatches = audit.filter((a) =>
      !q
        ? true
        : `${a.action} ${a.summary} ${a.organisation}`
            .toLowerCase()
            .includes(q)
    ).slice(0, 4);

    return { depMatches, evMatches, taskMatches, legalMatches, auditMatches };
  }, [deployments, evidence, tasks, legal, audit, q]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-slate-900/40"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200">
          <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search deployments, evidence, tasks, legal articles, or audit logs..."
            className="flex-1 text-sm text-slate-900 focus:outline-none"
          />
          <button
            type="button"
            aria-label="Close search"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-900"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-4 text-xs">
          {matches.depMatches.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-500 uppercase tracking-wide">
                Deployments
              </p>
              {matches.depMatches.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    onOpenDeployment(d);
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-md hover:bg-slate-100 flex items-center justify-between gap-2"
                >
                  <span className="font-medium text-slate-900">
                    {d.result.system_name || "Untitled"} v{d.version_number}
                  </span>
                  <span className="text-slate-500 font-mono">
                    {d.result.organisation_name} · {d.result.risk.risk_tier}
                  </span>
                </button>
              ))}
            </div>
          )}

          {matches.evMatches.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-500 uppercase tracking-wide">
                Evidence
              </p>
              {matches.evMatches.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    onNavigateTab("evidence");
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-md hover:bg-slate-100 flex items-center justify-between gap-2"
                >
                  <span className="font-medium text-slate-900">{ev.title}</span>
                  <span className="text-slate-500">{ev.deployment_name}</span>
                </button>
              ))}
            </div>
          )}

          {matches.taskMatches.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-500 uppercase tracking-wide">
                Compliance Tasks
              </p>
              {matches.taskMatches.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onNavigateTab("actions");
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-md hover:bg-slate-100 flex items-center justify-between gap-2"
                >
                  <span className="font-medium text-slate-900">{t.title}</span>
                  <span className="text-slate-500 font-mono">{t.article}</span>
                </button>
              ))}
            </div>
          )}

          {matches.legalMatches.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-500 uppercase tracking-wide">
                Legal Provisions
              </p>
              {matches.legalMatches.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onNavigateTab("legal");
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-md hover:bg-slate-100 flex items-center justify-between gap-2"
                >
                  <span className="font-medium text-slate-900">
                    {p.reference} — {p.title}
                  </span>
                  <span className="text-slate-500 font-mono">
                    {p.applies_from}
                  </span>
                </button>
              ))}
            </div>
          )}

          {matches.auditMatches.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-500 uppercase tracking-wide">
                Audit Events
              </p>
              {matches.auditMatches.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    onNavigateTab("audit");
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-md hover:bg-slate-100 flex items-center justify-between gap-2"
                >
                  <span className="font-medium text-slate-900 truncate">
                    {a.summary}
                  </span>
                  <span className="text-slate-500 font-mono shrink-0">
                    #{a.seq}
                  </span>
                </button>
              ))}
            </div>
          )}

          {matches.depMatches.length === 0 &&
            matches.evMatches.length === 0 &&
            matches.taskMatches.length === 0 &&
            matches.legalMatches.length === 0 &&
            matches.auditMatches.length === 0 && (
              <p className="text-center py-6 text-slate-500">
                No matching records found for “{query}”.
              </p>
            )}
        </div>
      </div>
    </div>
  );
}

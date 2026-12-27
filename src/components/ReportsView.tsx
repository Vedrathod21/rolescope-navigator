import React, { useState } from "react";
import {
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
} from "lucide-react";
import {
  type ComplianceTask,
  type EvidenceItem,
  type SavedDeployment,
  downloadTextFile,
} from "../types.js";

interface ReportsViewProps {
  deployments: SavedDeployment[];
  tasks: ComplianceTask[];
  evidence: EvidenceItem[];
  activeOrganisation?: string;
}

async function downloadBinary(url: string, body: unknown, fallbackName: string) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Export failed (${res.status})`);
  }
  const cd = res.headers.get("Content-Disposition") ?? "";
  const match = cd.match(/filename="([^"]+)"/);
  const filename = match?.[1] ?? fallbackName;
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(objectUrl);
}

export function ReportsView({
  deployments,
  tasks,
  evidence,
  activeOrganisation,
}: ReportsViewProps) {
  const [selectedId, setSelectedId] = useState(deployments[0]?.id ?? "");
  const [previewMd, setPreviewMd] = useState<string>("");
  const [previewTitle, setPreviewTitle] = useState<string>("");
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selected = deployments.find((d) => d.id === selectedId) ?? deployments[0];

  function attachedEvidenceFor(dep: SavedDeployment) {
    return evidence.filter(
      (ev) =>
        ev.deployment_name.toLowerCase() ===
        (dep.result.system_name || "").toLowerCase()
    );
  }

  async function loadExecutiveBrief() {
    if (!selected) return;
    setLoading("exec");
    setError(null);
    try {
      const res = await fetch("/api/reports/executive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(selected.context),
      });
      if (!res.ok) throw new Error("Unable to generate executive brief.");
      const data = (await res.json()) as { markdown: string };
      setPreviewTitle(`Executive Brief — ${selected.result.system_name}`);
      setPreviewMd(data.markdown);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setLoading(null);
    }
  }

  function loadDetailedLog() {
    if (!selected) return;
    setError(null);
    setPreviewTitle(`Detailed Decision Log — ${selected.result.system_name}`);
    setPreviewMd(selected.markdown);
  }

  async function exportSingleDocx() {
    if (!selected) return;
    setLoading("docx");
    setError(null);
    try {
      await downloadBinary(
        "/api/reports/docx",
        {
          context: selected.context,
          evidence: attachedEvidenceFor(selected),
        },
        "rolescope-deployment-report.docx"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "DOCX export failed.");
    } finally {
      setLoading(null);
    }
  }

  async function exportSinglePdf() {
    if (!selected) return;
    setLoading("pdf");
    setError(null);
    try {
      await downloadBinary(
        "/api/reports/pdf",
        {
          context: selected.context,
          evidence: attachedEvidenceFor(selected),
        },
        "rolescope-deployment-report.pdf"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF export failed.");
    } finally {
      setLoading(null);
    }
  }

  async function exportMaster(format: "docx" | "pdf") {
    setLoading(`master-${format}`);
    setError(null);
    try {
      await downloadBinary(
        `/api/reports/master/${format}`,
        {
          organisation_scope: activeOrganisation || "All Workspace Organisations",
          contexts: deployments.map((d) => d.context),
          evidence_count: evidence.length,
          open_tasks_count: tasks.filter((t) => t.status !== "done").length,
        },
        `rolescope-navigator-master-report.${format}`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Master ${format.toUpperCase()} export failed.`
      );
    } finally {
      setLoading(null);
    }
  }

  async function exportRegistryCsv() {
    setLoading("csv");
    setError(null);
    try {
      const res = await fetch("/api/reports/csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          results: deployments.map((d) => d.context),
        }),
      });
      if (!res.ok) throw new Error("CSV export failed.");
      const csv = await res.text();
      downloadTextFile(
        "rolescope-deployments-report.csv",
        csv,
        "text/csv;charset=utf-8"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "CSV export failed.");
    } finally {
      setLoading(null);
    }
  }

  function exportFullAuditBundle() {
    const bundle = {
      exported_at: new Date().toISOString(),
      product: "ROLESCOPE NAVIGATOR",
      engine_version: "2.0.0",
      organisation_scope: activeOrganisation || "all",
      deployments: deployments.map((d) => d.result),
      evidence,
      compliance_tasks: tasks,
    };
    downloadTextFile(
      "rolescope-audit-bundle.json",
      JSON.stringify(bundle, null, 2),
      "application/json;charset=utf-8"
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Deployment Reports & Legal Exports
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Download genuine server-generated DOCX and PDF legal reports,
            Markdown decision logs, formula-safe CSV registers, or JSON audit
            bundles with rule versions and evidence SHA-256 digests attached.
          </p>
        </div>

        {error && (
          <div className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white max-w-md"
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
          {selected && (
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {attachedEvidenceFor(selected).length} linked evidence item(s)
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            disabled={!selected || loading !== null}
            onClick={() => void exportSingleDocx()}
            className="text-left p-4 border border-slate-200 rounded-md hover:border-slate-400 disabled:opacity-50 transition-colors space-y-1.5"
          >
            <Download className="w-4 h-4 text-slate-700" aria-hidden="true" />
            <div className="text-sm font-semibold text-slate-900">
              {loading === "docx" ? "Generating DOCX..." : "Download DOCX"}
            </div>
            <div className="text-xs text-slate-500">
              Editable Word report with full rule trace & evidence hashes
            </div>
          </button>

          <button
            type="button"
            disabled={!selected || loading !== null}
            onClick={() => void exportSinglePdf()}
            className="text-left p-4 border border-slate-200 rounded-md hover:border-slate-400 disabled:opacity-50 transition-colors space-y-1.5"
          >
            <FileText className="w-4 h-4 text-slate-700" aria-hidden="true" />
            <div className="text-sm font-semibold text-slate-900">
              {loading === "pdf" ? "Generating PDF..." : "Download PDF"}
            </div>
            <div className="text-xs text-slate-500">
              Formal A4 legal brief ready for audit submission
            </div>
          </button>

          <button
            type="button"
            disabled={!selected || loading !== null}
            onClick={() => void loadExecutiveBrief()}
            className="text-left p-4 border border-slate-200 rounded-md hover:border-slate-400 disabled:opacity-50 transition-colors space-y-1.5"
          >
            <FileText className="w-4 h-4 text-slate-700" aria-hidden="true" />
            <div className="text-sm font-semibold text-slate-900">
              Preview Executive Brief
            </div>
            <div className="text-xs text-slate-500">
              Leadership summary & key risks in Markdown
            </div>
          </button>

          <button
            type="button"
            disabled={!selected}
            onClick={loadDetailedLog}
            className="text-left p-4 border border-slate-200 rounded-md hover:border-slate-400 disabled:opacity-50 transition-colors space-y-1.5"
          >
            <FileText className="w-4 h-4 text-slate-700" aria-hidden="true" />
            <div className="text-sm font-semibold text-slate-900">
              Preview Decision Log
            </div>
            <div className="text-xs text-slate-500">
              Rule-by-rule trace, conflicts & missing facts (.md)
            </div>
          </button>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Portfolio & Consolidated Governance Exports
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Scope: {activeOrganisation || "All Workspace Organisations"} ·{" "}
            <span className="font-mono tabular-nums">{deployments.length}</span>{" "}
            deployments ·{" "}
            <span className="font-mono tabular-nums">{evidence.length}</span>{" "}
            evidence records ·{" "}
            <span className="font-mono tabular-nums">
              {tasks.filter((t) => t.status !== "done").length}
            </span>{" "}
            open tasks.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            disabled={loading !== null}
            onClick={() => void exportMaster("docx")}
            className="text-left p-4 border border-slate-200 rounded-md hover:border-slate-400 disabled:opacity-50 transition-colors space-y-1.5"
          >
            <Download className="w-4 h-4 text-slate-700" aria-hidden="true" />
            <div className="text-sm font-semibold text-slate-900">
              {loading === "master-docx"
                ? "Generating..."
                : "Master Report (DOCX)"}
            </div>
            <div className="text-xs text-slate-500">
              Portfolio register, org mapping & audit levels A/B/C
            </div>
          </button>

          <button
            type="button"
            disabled={loading !== null}
            onClick={() => void exportMaster("pdf")}
            className="text-left p-4 border border-slate-200 rounded-md hover:border-slate-400 disabled:opacity-50 transition-colors space-y-1.5"
          >
            <FileText className="w-4 h-4 text-slate-700" aria-hidden="true" />
            <div className="text-sm font-semibold text-slate-900">
              {loading === "master-pdf"
                ? "Generating..."
                : "Master Report (PDF)"}
            </div>
            <div className="text-xs text-slate-500">
              Consolidated executive governance & audit PDF
            </div>
          </button>

          <button
            type="button"
            disabled={deployments.length === 0 || loading !== null}
            onClick={() => void exportRegistryCsv()}
            className="text-left p-4 border border-slate-200 rounded-md hover:border-slate-400 disabled:opacity-50 transition-colors space-y-1.5"
          >
            <FileSpreadsheet
              className="w-4 h-4 text-slate-700"
              aria-hidden="true"
            />
            <div className="text-sm font-semibold text-slate-900">
              Excel-Ready CSV
            </div>
            <div className="text-xs text-slate-500">
              Formula-safe spreadsheet export of deployments
            </div>
          </button>

          <button
            type="button"
            onClick={exportFullAuditBundle}
            className="text-left p-4 border border-slate-200 rounded-md hover:border-slate-400 transition-colors space-y-1.5"
          >
            <Download className="w-4 h-4 text-slate-700" aria-hidden="true" />
            <div className="text-sm font-semibold text-slate-900">
              Full JSON Bundle
            </div>
            <div className="text-xs text-slate-500">
              Deployments, evidence digests & compliance tasks
            </div>
          </button>
        </div>

        <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <span>
            Pre-generated Infinity Dynasty benchmark deliverable files (verified on disk):
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="/api/deliverables/rolescope-navigator-infinity-dynasty-report.docx"
              className="font-medium text-slate-900 underline underline-offset-4 hover:text-slate-700 whitespace-nowrap"
            >
              Download Benchmark DOCX
            </a>
            <a
              href="/api/deliverables/rolescope-navigator-infinity-dynasty-report.pdf"
              className="font-medium text-slate-900 underline underline-offset-4 hover:text-slate-700 whitespace-nowrap"
            >
              Download Benchmark PDF
            </a>
          </div>
        </div>
      </section>

      {previewMd && (
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              {previewTitle}
            </h3>
            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    `${previewTitle
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")}.md`,
                    previewMd,
                    "text/markdown;charset=utf-8"
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download .md
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Print Page
              </button>
            </div>
          </div>
          <pre className="p-4 bg-slate-950 text-slate-100 rounded-md text-xs font-mono leading-relaxed overflow-x-auto max-h-[560px] whitespace-pre-wrap break-words">
            {previewMd}
          </pre>
        </section>
      )}
    </div>
  );
}

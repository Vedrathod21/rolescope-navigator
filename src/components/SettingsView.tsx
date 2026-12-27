import React, { useEffect, useState } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import {
  type ComplianceTask,
  type EvidenceItem,
  type OrganisationProfile,
  type SavedDeployment,
  type SystemSettings,
  type WorkspaceMember,
  downloadTextFile,
} from "../types.js";

interface SettingsViewProps {
  settings: SystemSettings;
  registry: SavedDeployment[];
  evidence: EvidenceItem[];
  tasks: ComplianceTask[];
  organisations: OrganisationProfile[];
  members: WorkspaceMember[];
  onUpdateSettings: (next: SystemSettings) => void;
  onImportBackup: (data: {
    registry?: SavedDeployment[];
    evidence?: EvidenceItem[];
    tasks?: ComplianceTask[];
    organisations?: OrganisationProfile[];
    members?: WorkspaceMember[];
    settings?: SystemSettings;
  }) => void;
  onResetWorkspace: () => void;
}

interface HealthInfo {
  product: string;
  brand: string;
  version: string;
  rule_version: string;
  legal_catalog_version: string;
  audit_storage?: string;
}

interface SelfCheckResult {
  checked_at: string;
  health_ok: boolean;
  audit_chain_valid: boolean;
  legal_provisions: number;
  openapi_paths: number;
}

export function SettingsView({
  settings,
  registry,
  evidence,
  tasks,
  organisations,
  members,
  onUpdateSettings,
  onImportBackup,
  onResetWorkspace,
}: SettingsViewProps) {
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [selfCheck, setSelfCheck] = useState<SelfCheckResult | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data: HealthInfo) => setHealth(data))
      .catch(() => setHealth(null));
  }, []);

  async function runSelfCheck() {
    setChecking(true);
    try {
      const [hRes, aRes, lRes, oRes] = await Promise.all([
        fetch("/api/health"),
        fetch("/api/audit/verify"),
        fetch("/api/legal/articles"),
        fetch("/api/openapi.json"),
      ]);
      const aData = (await aRes.json()) as { valid?: boolean };
      const lData = (await lRes.json()) as { provisions?: unknown[] };
      const oData = (await oRes.json()) as { paths?: Record<string, unknown> };
      setSelfCheck({
        checked_at: new Date().toISOString(),
        health_ok: hRes.ok,
        audit_chain_valid: Boolean(aData.valid),
        legal_provisions: lData.provisions?.length ?? 0,
        openapi_paths: Object.keys(oData.paths ?? {}).length,
      });
    } catch {
      setSelfCheck({
        checked_at: new Date().toISOString(),
        health_ok: false,
        audit_chain_valid: false,
        legal_provisions: 0,
        openapi_paths: 0,
      });
    } finally {
      setChecking(false);
    }
  }

  function exportBackup() {
    const payload = {
      backup_version: "2.0.0",
      exported_at: new Date().toISOString(),
      registry,
      evidence,
      tasks,
      organisations,
      members,
      settings,
    };
    downloadTextFile(
      "rolescope-workspace-backup.json",
      JSON.stringify(payload, null, 2),
      "application/json;charset=utf-8"
    );
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setImportStatus("Backup file exceeds the 5 MB limit.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Record<
          string,
          unknown
        >;
        onImportBackup({
          registry: Array.isArray(parsed.registry)
            ? (parsed.registry as SavedDeployment[])
            : undefined,
          evidence: Array.isArray(parsed.evidence)
            ? (parsed.evidence as EvidenceItem[])
            : undefined,
          tasks: Array.isArray(parsed.tasks)
            ? (parsed.tasks as ComplianceTask[])
            : undefined,
          organisations: Array.isArray(parsed.organisations)
            ? (parsed.organisations as OrganisationProfile[])
            : undefined,
          members: Array.isArray(parsed.members)
            ? (parsed.members as WorkspaceMember[])
            : undefined,
          settings:
            parsed.settings && typeof parsed.settings === "object"
              ? (parsed.settings as SystemSettings)
              : undefined,
        });
        setImportStatus("Workspace backup restored successfully.");
      } catch {
        setImportStatus("Invalid JSON backup file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            System & Governance Metadata
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Active deterministic engine, rule version, and authoritative EU AI
            Act catalog running on this server.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-md divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-4">
            <p className="text-xs text-slate-500">Engine Version</p>
            <p className="text-sm font-semibold font-mono text-slate-900 mt-1">
              v{health?.version ?? "2.0.0"}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Rule Set Version</p>
            <p className="text-sm font-semibold font-mono text-slate-900 mt-1">
              {health?.rule_version ?? "2026.02-eu-ai-act-1.0"}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Legal Catalog Version</p>
            <p className="text-sm font-semibold font-mono text-slate-900 mt-1">
              {health?.legal_catalog_version ?? "2026.02"}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Audit Storage</p>
            <p className="text-sm font-semibold text-slate-900 mt-1">
              {health?.audit_storage === "append_only_jsonl"
                ? "Append-Only JSONL (Persistent)"
                : "Local Workspace + Memory Ledger"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={checking}
              onClick={() => void runSelfCheck()}
              className="px-3 py-1.5 font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              {checking ? "Checking..." : "Run System Self-Check"}
            </button>
            <a
              href="/api/openapi.json"
              className="font-medium text-slate-700 underline underline-offset-4 hover:text-slate-900 whitespace-nowrap"
            >
              OpenAPI 3.0 Spec (JSON)
            </a>
          </div>
          {selfCheck && (
            <span className="font-mono tabular-nums text-slate-600">
              API: {selfCheck.health_ok ? "OK" : "ERR"} · Chain:{" "}
              {selfCheck.audit_chain_valid ? "VALID" : "INVALID"} · Legal:{" "}
              {selfCheck.legal_provisions} · Routes: {selfCheck.openapi_paths}
            </span>
          )}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900">
          Governance Policy Preferences
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">
              Default Assessor Name
            </span>
            <input
              type="text"
              value={settings.default_assessor}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  default_assessor: e.target.value,
                })
              }
              placeholder="e.g. AI Governance Team"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">
              Retention Policy Window (days)
            </span>
            <input
              type="number"
              min={30}
              max={3650}
              value={settings.retention_days}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  retention_days: Math.max(30, Number(e.target.value) || 365),
                })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
            />
          </label>
        </div>

        <div className="space-y-2.5 pt-1">
          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.require_review_on_unknowns}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  require_review_on_unknowns: e.target.checked,
                })
              }
              className="accent-slate-900"
            />
            Flag assessments with unknown fields for human legal review (always
            enforced by server engine)
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.export_include_disclaimer}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  export_include_disclaimer: e.target.checked,
                })
              }
              className="accent-slate-900"
            />
            Include legal non-advice disclaimer in all exported reports
          </label>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900">
          Backup, Restore & Reset
        </h3>
        {importStatus && (
          <p className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
            {importStatus}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={exportBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Workspace Backup (JSON)
          </button>

          <label className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap">
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import Backup JSON
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Local Workspace
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 border border-red-300 bg-red-50 rounded-md">
              <span className="text-xs text-red-800 font-medium">
                Clear all saved local records?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetWorkspace();
                  setConfirmReset(false);
                  setImportStatus("Local workspace cleared.");
                }}
                className="text-xs font-semibold text-red-800 underline underline-offset-4"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-xs text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

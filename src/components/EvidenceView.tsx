import React, { useMemo, useState } from "react";
import { Download, ExternalLink, Lock, Trash2, Upload } from "lucide-react";
import {
  EVIDENCE_CATEGORY_LABELS,
  type EvidenceCategory,
  type EvidenceItem,
  type EvidenceStatus,
  type SavedDeployment,
  formatBytes,
  formatShortDate,
} from "../types.js";

interface EvidenceViewProps {
  deployments: SavedDeployment[];
  evidence: EvidenceItem[];
  authToken?: string | null;
  authPermissions?: string[];
  onOpenAuth?: () => void;
  onAddEvidence: (item: EvidenceItem) => void;
  onUpdateStatus: (id: string, status: EvidenceStatus) => void;
  onDeleteEvidence: (id: string) => void;
}

const RULE_OPTIONS = [
  "R-01",
  "R-02",
  "R-03",
  "R-04",
  "R-05",
  "R-06",
  "R-07",
  "R-G1",
  "K-01",
  "K-02",
  "K-03",
  "K-04",
  "K-05",
  "K-06",
];

function isSafeExternalUrl(raw: string): boolean {
  if (!raw.trim()) return true;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function EvidenceView({
  deployments,
  evidence,
  authToken,
  authPermissions = [],
  onOpenAuth,
  onAddEvidence,
  onUpdateStatus,
  onDeleteEvidence,
}: EvidenceViewProps) {
  const [title, setTitle] = useState("");
  const [deploymentName, setDeploymentName] = useState(
    deployments[0]?.result.system_name ?? ""
  );
  const [category, setCategory] = useState<EvidenceCategory>("technical_doc");
  const [externalUrl, setExternalUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [linkedRules, setLinkedRules] = useState<string[]>(["R-02", "K-03"]);
  const [file, setFile] = useState<File | null>(null);
  const [storeInVault, setStoreInVault] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const canUploadVault = Boolean(
    authToken && authPermissions.includes("upload_evidence")
  );

  const filtered = useMemo(() => {
    if (statusFilter === "all") return evidence;
    return evidence.filter((e) => e.status === statusFilter);
  }, [evidence, statusFilter]);

  function toggleRule(ruleId: string) {
    setLinkedRules((prev) =>
      prev.includes(ruleId)
        ? prev.filter((r) => r !== ruleId)
        : [...prev, ruleId]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError("Please provide an evidence title.");
      return;
    }
    if (externalUrl.trim() && !isSafeExternalUrl(externalUrl)) {
      setError("External URL must begin with https:// or http://.");
      return;
    }

    setSubmitting(true);
    try {
      let contentBase64 = "";
      if (file) {
        if (file.size > 10 * 1024 * 1024) {
          throw new Error("File exceeds the 10 MB size limit.");
        }
        const maxInlineBytes = canUploadVault && storeInVault ? 10 * 1024 * 1024 : 1_400_000;
        if (file.size <= maxInlineBytes) {
          const buf = await file.arrayBuffer();
          const bytes = new Uint8Array(buf);
          let binary = "";
          for (let i = 0; i < bytes.byteLength; i += 1) {
            binary += String.fromCharCode(bytes[i]);
          }
          contentBase64 = window.btoa(binary);
        }
      }

      const matchedDep = deployments.find(
        (d) => d.result.system_name === deploymentName
      );

      // Authenticated AES-256-GCM encrypted vault upload when file attached
      if (canUploadVault && storeInVault && file && contentBase64) {
        const res = await fetch("/api/vault/upload", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            title: title.trim(),
            deployment_name: deploymentName || "General Governance",
            category,
            filename: file.name,
            mime_type: file.type || "application/octet-stream",
            content_base64: contentBase64,
            external_url: externalUrl.trim(),
            linked_rules: linkedRules,
            notes: notes.trim(),
          }),
        });
        const data = (await res.json()) as {
          evidence?: EvidenceItem;
          error?: string;
        };
        if (!res.ok || !data.evidence) {
          throw new Error(data.error || "Encrypted vault upload failed.");
        }
        onAddEvidence(data.evidence);
        setTitle("");
        setExternalUrl("");
        setNotes("");
        setFile(null);
        return;
      }

      const res = await fetch("/api/evidence/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          filename: file?.name ?? "",
          mime_type: file?.type ?? "",
          size_bytes: file?.size ?? 0,
          external_url: externalUrl.trim(),
          content_base64: contentBase64,
          organisation: matchedDep?.result.organisation_name ?? "Unspecified",
          uploaded_by: "assessor",
        }),
      });
      const data = (await res.json()) as {
        valid?: boolean;
        sha256?: string;
        validated_at?: string;
        error?: string;
      };
      if (!res.ok || !data.sha256) {
        throw new Error(data.error || "Evidence validation failed.");
      }

      onAddEvidence({
        id: data.sha256.slice(0, 12) + "-" + Date.now().toString(36),
        deployment_name: deploymentName || "General Governance",
        organisation_name: matchedDep?.result.organisation_name ?? "Unspecified",
        title: title.trim(),
        category,
        filename: file?.name ?? "",
        mime_type: file?.type ?? "",
        size_bytes: file?.size ?? 0,
        sha256: data.sha256,
        external_url: externalUrl.trim(),
        linked_rules: linkedRules,
        status: "pending",
        uploaded_by: "assessor",
        uploaded_at: data.validated_at ?? new Date().toISOString(),
        notes: notes.trim(),
        vault_id: null,
      });

      setTitle("");
      setExternalUrl("");
      setNotes("");
      setFile(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not register evidence."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Add Evidence Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Register Evidence
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Attach files or official links with server-verified SHA-256 checksums.
          </p>
        </div>

        {error && (
          <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-md p-3">
            {error}
          </div>
        )}

        <label className="block">
          <span className="text-xs font-medium text-slate-700">Title *</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Vendor Intended-Purpose Spec"
            className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-700">
            Deployment
          </span>
          <select
            value={deploymentName}
            onChange={(e) => setDeploymentName(e.target.value)}
            className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            <option value="">General Governance</option>
            {deployments.map((d) => (
              <option key={d.id} value={d.result.system_name}>
                {d.result.system_name} ({d.result.organisation_name})
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-700">Category</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as EvidenceCategory)}
            className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
          >
            {Object.entries(EVIDENCE_CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-700">
            Attach File (max 10 MB)
          </span>
          <input
            type="file"
            accept=".pdf,.docx,.xlsx,.txt,.md,.csv,.json,.png,.jpg,.jpeg"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="mt-1 w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-300 file:bg-slate-50 file:text-xs file:font-medium file:text-slate-700"
          />
        </label>

        {canUploadVault ? (
          <label className="flex items-start gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={storeInVault}
              onChange={(e) => setStoreInVault(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              Encrypt & store file bytes in local vault (AES-256-GCM at rest,
              scoped to your organisation).
            </span>
          </label>
        ) : (
          onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full text-left text-xs text-slate-600 border border-dashed border-slate-300 rounded-md p-2.5 hover:bg-slate-50 inline-flex items-center gap-2"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Sign in to store encrypted files in the org-isolated vault.
            </button>
          )
        )}

        <label className="block">
          <span className="text-xs font-medium text-slate-700">
            External Reference URL (optional)
          </span>
          <input
            type="url"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            placeholder="https://..."
            className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </label>

        <div>
          <span className="text-xs font-medium text-slate-700 block mb-1.5">
            Mapped Engine Rules
          </span>
          <div className="flex flex-wrap gap-1.5">
            {RULE_OPTIONS.map((rule) => {
              const active = linkedRules.includes(rule);
              return (
                <button
                  key={rule}
                  type="button"
                  onClick={() => toggleRule(rule)}
                  className={`px-2 py-1 text-[11px] font-mono rounded border transition-colors ${
                    active
                      ? "bg-slate-900 border-slate-900 text-white"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {rule}
                </button>
              );
            })}
          </div>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-slate-700">Notes</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          {submitting ? "Hashing & Validating..." : "Register Evidence"}
        </button>
      </form>

      {/* Evidence Library Table */}
      <section className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Evidence Library ({evidence.length})
            </h2>
            <p className="text-xs text-slate-500">
              Metadata and SHA-256 digests persist locally; file bytes are hashed
              without storing untrusted files on disk.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(["all", "pending", "verified", "rejected"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-2.5 py-1 text-xs font-medium rounded capitalize ${
                  statusFilter === s
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              No evidence records yet
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Register vendor docs, fine-tuning logs, or risk assessments to back
              your classification decisions.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filtered.map((item) => (
              <article key={item.id} className="p-4 space-y-2 hover:bg-slate-50">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.deployment_name} ·{" "}
                      {EVIDENCE_CATEGORY_LABELS[item.category]} ·{" "}
                      <span className="font-mono tabular-nums">
                        {formatShortDate(item.uploaded_at)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Review status for ${item.title}`}
                      value={item.status}
                      onChange={(e) =>
                        onUpdateStatus(item.id, e.target.value as EvidenceStatus)
                      }
                      className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                    >
                      <option value="pending">Pending Review</option>
                      <option value="verified">Verified</option>
                      <option value="rejected">Rejected</option>
                    </select>
                    <button
                      type="button"
                      aria-label={`Delete ${item.title}`}
                      onClick={() => onDeleteEvidence(item.id)}
                      className="text-slate-400 hover:text-red-700 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-slate-500">
                  <span>SHA-256: {item.sha256.slice(0, 16)}…</span>
                  {item.filename && (
                    <span>
                      {item.filename} ({formatBytes(item.size_bytes)})
                    </span>
                  )}
                  <span>Rules: {item.linked_rules.join(", ") || "—"}</span>
                  {item.vault_id && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!authToken) {
                          onOpenAuth?.();
                          return;
                        }
                        try {
                          const res = await fetch(
                            `/api/vault/${encodeURIComponent(item.vault_id!)}/download`,
                            {
                              headers: { Authorization: `Bearer ${authToken}` },
                            }
                          );
                          if (!res.ok) {
                            const body = (await res.json().catch(() => ({}))) as {
                              error?: string;
                            };
                            throw new Error(body.error || "Download failed.");
                          }
                          const blob = await res.blob();
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = item.filename || "evidence.bin";
                          a.click();
                          URL.revokeObjectURL(url);
                        } catch (err) {
                          setError(
                            err instanceof Error ? err.message : "Could not decrypt file."
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1 text-slate-800 hover:text-slate-950 underline"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      Vault Encrypted · Download
                    </button>
                  )}
                  {item.external_url && isSafeExternalUrl(item.external_url) && (
                    <a
                      href={item.external_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 underline"
                    >
                      Source
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </div>

                {item.notes && (
                  <p className="text-xs text-slate-600">{item.notes}</p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

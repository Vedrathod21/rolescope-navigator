import React, { useEffect, useState } from "react";
import { Download, RefreshCw, ShieldCheck } from "lucide-react";
import {
  type AuditChainVerification,
  type AuditRecord,
  downloadTextFile,
} from "../types.js";

export function AuditView() {
  const [records, setRecords] = useState<AuditRecord[]>([]);
  const [verification, setVerification] =
    useState<AuditChainVerification | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadAudit() {
    setLoading(true);
    try {
      const res = await fetch("/api/audit?limit=150");
      const data = (await res.json()) as {
        records: AuditRecord[];
        verification: AuditChainVerification;
      };
      setRecords(data.records ?? []);
      setVerification(data.verification ?? null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAudit();
  }, []);

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Tamper-Evident Audit Ledger
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Every classification, comparison, and evidence registration is chained
            using SHA-256 digests so alterations are immediately detectable.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAudit()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Verify Chain
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                "rolescope-audit-ledger.json",
                JSON.stringify({ verification, records }, null, 2),
                "application/json;charset=utf-8"
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Ledger
          </button>
        </div>
      </section>

      {verification && (
        <div
          className={`border rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 text-sm ${
            verification.valid
              ? "bg-emerald-50/60 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-900"
          }`}
        >
          <div className="inline-flex items-center gap-2 font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            {verification.valid
              ? "SHA-256 hash chain integrity verified — no tampering detected."
              : `Integrity check failed at record #${verification.broken_at_seq}: ${verification.reason}`}
          </div>
          <span className="font-mono text-xs tabular-nums">
            {verification.total_records} record(s) checked
          </span>
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                <th className="py-2.5 px-4 whitespace-nowrap">#</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Timestamp</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Action</th>
                <th className="py-2.5 px-4">Summary</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Rule Set</th>
                <th className="py-2.5 px-4 whitespace-nowrap">SHA-256 Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {records.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">
                    {rec.seq}
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {rec.timestamp.slice(0, 19).replace("T", " ")} UTC
                  </td>
                  <td className="py-2.5 px-4 font-mono font-medium text-slate-900 whitespace-nowrap">
                    {rec.action}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{rec.summary}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                    v{rec.rule_version}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                    {rec.entry_hash.slice(0, 12)}…
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

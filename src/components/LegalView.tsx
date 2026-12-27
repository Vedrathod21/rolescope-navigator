import React, { useEffect, useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import type { LegalProvision } from "../types.js";

export function LegalView() {
  const [provisions, setProvisions] = useState<LegalProvision[]>([]);
  const [catalogVersion, setCatalogVersion] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/legal/articles")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load legal catalog.");
        return res.json();
      })
      .then(
        (data: { catalog_version: string; provisions: LegalProvision[] }) => {
          setCatalogVersion(data.catalog_version);
          setProvisions(data.provisions ?? []);
        }
      )
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Unable to load legal sources."
        );
      });
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return provisions.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (!q) return true;
      return [p.reference, p.title, p.summary, p.mapped_rules.join(" ")]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [provisions, query, statusFilter]);

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Legal Intelligence — Regulation (EU) 2024/1689
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Authoritative EUR-Lex references mapped to deterministic engine
              rules. Enacted law is strictly separated from operational
              interpretation.
            </p>
          </div>
          {catalogVersion && (
            <span className="text-xs font-mono text-slate-500">
              Catalog v{catalogVersion}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search article, rule ID, or definition..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                ["all", "All Sources"],
                ["enacted_law", "Enacted Law"],
                ["interpretation", "Interpretation"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-3 py-1 text-xs font-medium rounded whitespace-nowrap ${
                  statusFilter === val
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-3">
            {error}
          </p>
        )}

        <div className="divide-y divide-slate-200 border-t border-slate-200">
          {filtered.map((p) => (
            <article key={p.id} className="py-4 space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-mono font-semibold text-slate-900">
                    {p.reference}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span
                    className={
                      p.status === "enacted_law"
                        ? "text-emerald-700 font-medium"
                        : "text-amber-700 font-medium"
                    }
                  >
                    {p.status === "enacted_law"
                      ? "Enacted Law"
                      : "Non-Binding Interpretation"}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    Applies from {p.applies_from}
                  </span>
                </div>
                <a
                  href={p.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap"
                >
                  EUR-Lex Official Text
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
              <h3 className="text-sm font-semibold text-slate-900">{p.title}</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {p.summary}
              </p>
              <p className="text-xs text-slate-500">
                Mapped rules:{" "}
                <span className="font-mono text-slate-700">
                  {p.mapped_rules.join(", ")}
                </span>{" "}
                · Published{" "}
                <span className="font-mono tabular-nums">
                  {p.published_date}
                </span>{" "}
                · Verified{" "}
                <span className="font-mono tabular-nums">
                  {p.last_verified}
                </span>
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

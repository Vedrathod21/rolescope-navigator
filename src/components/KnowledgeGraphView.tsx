import React, { useMemo, useState } from "react";
import type { EvidenceItem, SavedDeployment } from "../types.js";

interface KnowledgeGraphViewProps {
  deployments: SavedDeployment[];
  evidence: EvidenceItem[];
}

type NodeLayer = "role" | "rule" | "article" | "risk";

interface GraphNode {
  id: string;
  label: string;
  sublabel: string;
  layer: NodeLayer;
  x: number;
  y: number;
  description: string;
}

interface GraphEdge {
  from: string;
  to: string;
}

const NODES: GraphNode[] = [
  // Layer 1: Roles (x = 90)
  { id: "role-deployer", label: "Deployer", sublabel: "Art. 3(4)", layer: "role", x: 95, y: 70, description: "Uses an AI system under own authority (non-personal)." },
  { id: "role-provider", label: "Provider", sublabel: "Art. 3(3)", layer: "role", x: 95, y: 165, description: "Develops or places AI system under own name/trademark." },
  { id: "role-importer", label: "Importer", sublabel: "Art. 3(6)", layer: "role", x: 95, y: 260, description: "EU entity placing third-country provider's system on EU market." },
  { id: "role-dist", label: "Distributor", sublabel: "Art. 3(7)", layer: "role", x: 95, y: 355, description: "Downstream reseller making system available on EU market." },
  { id: "role-authrep", label: "Auth. Rep.", sublabel: "Art. 3(5)", layer: "role", x: 95, y: 450, description: "Holds written mandate from non-EU provider." },

  // Layer 2: Deterministic Rules (x = 340)
  { id: "rule-r01", label: "R-01 / R-07", sublabel: "Use Authority", layer: "rule", x: 345, y: 70, description: "Evaluates operational use under own authority vs personal exclusion." },
  { id: "rule-r03", label: "R-03 Upgrade", sublabel: "Art. 25 Trigger", layer: "rule", x: 345, y: 165, description: "Rebranding, substantial modification, or intended-purpose change upgrades role to Provider." },
  { id: "rule-k01", label: "K-01 Ban Check", sublabel: "Unacceptable Risk", layer: "rule", x: 345, y: 260, description: "Screens prohibited practices (social scoring, manipulation, scraping, workplace emotion)." },
  { id: "rule-k02-03", label: "K-02 / K-03", sublabel: "High-Risk Routes", layer: "rule", x: 345, y: 355, description: "Checks Annex I product safety components and Annex III standalone use cases." },
  { id: "rule-k04-05", label: "K-04 / K-05", sublabel: "Derogation / Profile", layer: "rule", x: 345, y: 450, description: "Checks Art. 6(3) narrow-task exit and hard profiling override." },
  { id: "rule-k06", label: "K-06 Disclose", sublabel: "Transparency", layer: "rule", x: 345, y: 540, description: "Checks direct interaction, synthetic content, emotion/biometric notice triggers." },

  // Layer 3: Legal Provisions (x = 610)
  { id: "art-5", label: "Art. 5", sublabel: "Prohibited Practices", layer: "article", x: 615, y: 110, description: "Applies from 2025-02-02. Unacceptable-risk AI practices prohibited." },
  { id: "art-25", label: "Art. 25", sublabel: "Value Chain Upgrade", layer: "article", x: 615, y: 210, description: "Transfers full Provider obligations on rebranding, fine-tuning, or purpose change." },
  { id: "art-6-1", label: "Art. 6(1) · Annex I", sublabel: "Product Safety", layer: "article", x: 615, y: 310, description: "Extended application from 2027-08-02 for regulated harmonisation products." },
  { id: "art-6-2", label: "Art. 6(2) · Annex III", sublabel: "8 High-Risk Areas", layer: "article", x: 615, y: 410, description: "Biometrics, critical infra, education, employment, essential services, law enforcement, migration, justice." },
  { id: "art-50", label: "Art. 50", sublabel: "Transparency Duties", layer: "article", x: 615, y: 515, description: "Disclosure and marking duties for chatbots, generative AI, and biometric notices." },

  // Layer 4: Risk Tiers & Deliverables (x = 875)
  { id: "risk-prohibited", label: "Prohibited", sublabel: "Stop / Escalate", layer: "risk", x: 870, y: 110, description: "Deployment blocked pending legal counsel review." },
  { id: "risk-high", label: "High-Risk", sublabel: "Art. 16 / 26 Duties", layer: "risk", x: 870, y: 265, description: "Full QMS, risk management, conformity assessment, logging & human oversight." },
  { id: "risk-limited", label: "Limited-Risk", sublabel: "Notice & Marking", layer: "risk", x: 870, y: 415, description: "Transparency disclosures and synthetic content labeling." },
  { id: "risk-minimal", label: "Minimal-Risk", sublabel: "Baseline Record", layer: "risk", x: 870, y: 530, description: "Voluntary codes of conduct and baseline decision log retention." },
];

const EDGES: GraphEdge[] = [
  { from: "role-deployer", to: "rule-r01" },
  { from: "role-deployer", to: "rule-r03" },
  { from: "role-provider", to: "rule-r03" },
  { from: "role-importer", to: "rule-r03" },
  { from: "role-dist", to: "rule-r03" },
  { from: "role-authrep", to: "rule-k02-03" },
  { from: "rule-r01", to: "rule-k06" },
  { from: "rule-r03", to: "art-25" },
  { from: "rule-k01", to: "art-5" },
  { from: "rule-k02-03", to: "art-6-1" },
  { from: "rule-k02-03", to: "art-6-2" },
  { from: "rule-k04-05", to: "art-6-2" },
  { from: "rule-k06", to: "art-50" },
  { from: "art-25", to: "risk-high" },
  { from: "art-5", to: "risk-prohibited" },
  { from: "art-6-1", to: "risk-high" },
  { from: "art-6-2", to: "risk-high" },
  { from: "art-6-2", to: "risk-minimal" },
  { from: "art-50", to: "risk-limited" },
];

const LAYER_STYLES: Record<NodeLayer, { fill: string; stroke: string; text: string }> = {
  role: { fill: "#F8FAFC", stroke: "#475569", text: "#0F172A" },
  rule: { fill: "#EFF6FF", stroke: "#1D4ED8", text: "#1E3A8A" },
  article: { fill: "#FFFBEB", stroke: "#B45309", text: "#78350F" },
  risk: { fill: "#F1F5F9", stroke: "#0F172A", text: "#0F172A" },
};

export function KnowledgeGraphView({
  deployments,
  evidence,
}: KnowledgeGraphViewProps) {
  const [selectedId, setSelectedId] = useState<string>("rule-r03");

  const selectedNode = useMemo(
    () => NODES.find((n) => n.id === selectedId) ?? NODES[0],
    [selectedId]
  );

  const connectedIds = useMemo(() => {
    const set = new Set<string>([selectedId]);
    for (const e of EDGES) {
      if (e.from === selectedId) set.add(e.to);
      if (e.to === selectedId) set.add(e.from);
    }
    return set;
  }, [selectedId]);

  const linkedDeployments = useMemo(() => {
    if (selectedNode.id === "role-provider") {
      return deployments.filter((d) => d.result.role.primary_role === "provider");
    }
    if (selectedNode.id === "role-deployer") {
      return deployments.filter((d) => d.result.role.primary_role === "deployer");
    }
    if (selectedNode.id === "rule-r03" || selectedNode.id === "art-25") {
      return deployments.filter((d) => d.result.role.role_upgrade_triggered);
    }
    if (selectedNode.id === "risk-prohibited" || selectedNode.id === "art-5") {
      return deployments.filter((d) => d.result.risk.risk_tier === "prohibited");
    }
    if (selectedNode.id === "risk-high" || selectedNode.id === "art-6-2") {
      return deployments.filter((d) => d.result.risk.risk_tier === "high_risk");
    }
    if (selectedNode.id === "risk-limited" || selectedNode.id === "art-50") {
      return deployments.filter((d) => d.result.risk.risk_tier === "limited_risk");
    }
    if (selectedNode.id === "risk-minimal") {
      return deployments.filter((d) => d.result.risk.risk_tier === "minimal_risk");
    }
    return [];
  }, [deployments, selectedNode]);

  const nodeMap = useMemo(() => {
    const m = new Map<string, GraphNode>();
    for (const n of NODES) m.set(n.id, n);
    return m;
  }, []);

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Regulatory & Rule Knowledge Graph
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Interactive architecture linking EU AI Act roles, deterministic
              engine rules, Regulation (EU) 2024/1689 provisions, and risk
              outcomes. Click any node to trace dependencies and matching
              deployments.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span>Roles</span>
            <span className="text-blue-700 font-medium">Rules</span>
            <span className="text-amber-700 font-medium">Legal Articles</span>
            <span className="text-slate-900 font-semibold">Risk Tiers</span>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-md bg-slate-50/40">
          <svg
            viewBox="0 0 980 600"
            className="w-full min-w-[780px] h-auto block"
            role="img"
            aria-label="Interactive EU AI Act role, rule, legal article, and risk tier knowledge graph"
          >
            {/* Column labels */}
            <text x="95" y="28" textAnchor="middle" fill="#64748B" fontSize="11" fontWeight="600">
              ACTORS / ROLES
            </text>
            <text x="345" y="28" textAnchor="middle" fill="#64748B" fontSize="11" fontWeight="600">
              ENGINE RULES
            </text>
            <text x="615" y="28" textAnchor="middle" fill="#64748B" fontSize="11" fontWeight="600">
              EU AI ACT ARTICLES
            </text>
            <text x="870" y="28" textAnchor="middle" fill="#64748B" fontSize="11" fontWeight="600">
              RISK OUTCOMES
            </text>

            {/* Edges */}
            {EDGES.map((edge) => {
              const from = nodeMap.get(edge.from);
              const to = nodeMap.get(edge.to);
              if (!from || !to) return null;
              const isHighlighted =
                edge.from === selectedId || edge.to === selectedId;
              return (
                <path
                  key={`${edge.from}-${edge.to}`}
                  d={`M ${from.x + 76} ${from.y} C ${(from.x + to.x) / 2} ${from.y}, ${(from.x + to.x) / 2} ${to.y}, ${to.x - 76} ${to.y}`}
                  fill="none"
                  stroke={isHighlighted ? "#0F172A" : "#CBD5E1"}
                  strokeWidth={isHighlighted ? 2.2 : 1.1}
                  opacity={isHighlighted ? 1 : 0.65}
                />
              );
            })}

            {/* Nodes */}
            {NODES.map((node) => {
              const style = LAYER_STYLES[node.layer];
              const isSelected = node.id === selectedId;
              const isConnected = connectedIds.has(node.id);
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x - 76}, ${node.y - 24})`}
                  onClick={() => setSelectedId(node.id)}
                  style={{ cursor: "pointer" }}
                  opacity={isConnected ? 1 : 0.35}
                >
                  <rect
                    width="152"
                    height="48"
                    rx="6"
                    fill={isSelected ? "#0F172A" : style.fill}
                    stroke={isSelected ? "#0F172A" : style.stroke}
                    strokeWidth={isSelected ? 2 : 1.2}
                  />
                  <text
                    x="76"
                    y="21"
                    textAnchor="middle"
                    fill={isSelected ? "#FFFFFF" : style.text}
                    fontSize="11.5"
                    fontWeight="600"
                  >
                    {node.label}
                  </text>
                  <text
                    x="76"
                    y="36"
                    textAnchor="middle"
                    fill={isSelected ? "#CBD5E1" : "#64748B"}
                    fontSize="9.5"
                  >
                    {node.sublabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
            Selected Node · {selectedNode.layer}
          </p>
          <h3 className="text-base font-semibold text-slate-900">
            {selectedNode.label} ({selectedNode.sublabel})
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            {selectedNode.description}
          </p>
          <p className="text-xs text-slate-500 pt-2">
            Connected elements:{" "}
            <span className="font-mono tabular-nums text-slate-800">
              {connectedIds.size - 1}
            </span>{" "}
            · Registered evidence records in workspace:{" "}
            <span className="font-mono tabular-nums text-slate-800">
              {evidence.length}
            </span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Matching Saved Deployments ({linkedDeployments.length})
          </h3>
          {linkedDeployments.length === 0 ? (
            <p className="text-xs text-slate-500">
              No saved deployments currently map directly to this node (or
              select a Role, Art. 25, Article 5/6/50, or Risk outcome node).
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 text-xs">
              {linkedDeployments.slice(0, 6).map((d) => (
                <li
                  key={d.id}
                  className="py-2 flex items-center justify-between gap-2"
                >
                  <span className="font-medium text-slate-900">
                    {d.result.system_name || "Untitled"}
                  </span>
                  <span className="text-slate-500 font-mono">
                    {d.result.organisation_name} · v{d.version_number}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

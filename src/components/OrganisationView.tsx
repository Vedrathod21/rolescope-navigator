import React, { useState } from "react";
import { Building2, Plus, ShieldCheck, Trash2, Users } from "lucide-react";
import {
  type OrganisationProfile,
  WORKSPACE_ROLE_LABELS,
  WORKSPACE_ROLE_PERMISSIONS,
  type WorkspaceMember,
  type WorkspaceRole,
  formatShortDate,
} from "../types.js";

interface OrganisationViewProps {
  mode: "organisations" | "rbac";
  organisations: OrganisationProfile[];
  activeOrgName: string; // "" means All Organisations
  members: WorkspaceMember[];
  activeRole: WorkspaceRole;
  deploymentCounts: Record<string, number>;
  onSelectOrg: (orgName: string) => void;
  onAddOrg: (org: OrganisationProfile) => void;
  onDeleteOrg: (id: string) => void;
  onAddMember: (member: WorkspaceMember) => void;
  onUpdateMemberRole: (id: string, role: WorkspaceRole) => void;
  onDeleteMember: (id: string) => void;
  onSelectActiveRole: (role: WorkspaceRole) => void;
}

const PERMISSION_LABELS: Record<string, string> = {
  manage_org: "Manage Org",
  classify: "Run Classifier",
  signoff_review: "Legal Sign-Off",
  edit_tasks: "Manage Tasks",
  update_assigned_tasks: "Update Tasks",
  upload_evidence: "Register Evidence",
  verify_evidence: "Verify Evidence",
  export_reports: "Export Reports",
  view_registry: "View Registry",
  view_audit: "View Audit",
};

export function OrganisationView({
  mode,
  organisations,
  activeOrgName,
  members,
  activeRole,
  deploymentCounts,
  onSelectOrg,
  onAddOrg,
  onDeleteOrg,
  onAddMember,
  onUpdateMemberRole,
  onDeleteMember,
  onSelectActiveRole,
}: OrganisationViewProps) {
  const [orgName, setOrgName] = useState("");
  const [orgJurisdiction, setOrgJurisdiction] = useState("European Union");
  const [orgSector, setOrgSector] = useState("Financial Services");
  const [orgError, setOrgError] = useState("");

  const [memberName, setMemberName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<WorkspaceRole>("compliance_officer");
  const [memberOrg, setMemberOrg] = useState(organisations[0]?.name ?? "");
  const [memberError, setMemberError] = useState("");

  function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = orgName.trim();
    if (!trimmed) {
      setOrgError("Organisation name is required.");
      return;
    }
    if (organisations.some((o) => o.name.toLowerCase() === trimmed.toLowerCase())) {
      setOrgError("An organisation with this name already exists.");
      return;
    }
    onAddOrg({
      id: `org-${Date.now().toString(36)}`,
      name: trimmed,
      jurisdiction: orgJurisdiction.trim() || "European Union",
      sector: orgSector.trim() || "General",
      created_at: new Date().toISOString(),
    });
    setOrgName("");
    setOrgError("");
  }

  function handleCreateMember(e: React.FormEvent) {
    e.preventDefault();
    if (!memberName.trim() || !memberEmail.trim()) {
      setMemberError("Name and email are required.");
      return;
    }
    onAddMember({
      id: `mem-${Date.now().toString(36)}`,
      name: memberName.trim(),
      email: memberEmail.trim(),
      role: memberRole,
      organisation: memberOrg || organisations[0]?.name || "All Organisations",
      active: true,
    });
    setMemberName("");
    setMemberEmail("");
    setMemberError("");
  }

  if (mode === "organisations") {
    return (
      <div className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Organisation Management & Workspace Scoping
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Switch active organisation scope to isolate Registry, Evidence,
                Actions, Reports, and Audit views by entity. Stored locally in
                your browser workspace; server-side multi-tenant database
                isolation requires PostgreSQL or Firestore provisioning.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectOrg("")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap ${
                activeOrgName === ""
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              Show All Organisations
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Organisation</th>
                  <th className="py-2.5 px-4">Jurisdiction</th>
                  <th className="py-2.5 px-4">Sector</th>
                  <th className="py-2.5 px-4 text-right">Deployments</th>
                  <th className="py-2.5 px-4 text-right">Created</th>
                  <th className="py-2.5 px-4 text-right">Scope</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {organisations.map((org) => {
                  const isActive =
                    activeOrgName.toLowerCase() === org.name.toLowerCase();
                  const count = deploymentCounts[org.name.toLowerCase()] ?? 0;
                  return (
                    <tr key={org.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        <span className="inline-flex items-center gap-2">
                          <Building2
                            className="w-3.5 h-3.5 text-slate-400"
                            aria-hidden="true"
                          />
                          {org.name}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {org.jurisdiction}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {org.sector}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-700 text-right">
                        {count}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 text-right">
                        {formatShortDate(org.created_at)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={() => onSelectOrg(isActive ? "" : org.name)}
                            className={`underline underline-offset-4 ${
                              isActive
                                ? "font-semibold text-slate-900"
                                : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            {isActive ? "Active Scope" : "Switch Scope"}
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${org.name}`}
                            onClick={() => onDeleteOrg(org.id)}
                            className="text-slate-400 hover:text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {organisations.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-6 px-4 text-center text-xs text-slate-500"
                    >
                      No organisation profiles added yet. Create one below to
                      filter workspace views.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Add Organisation Entity
          </h3>
          {orgError && (
            <p className="text-xs text-red-700">{orgError}</p>
          )}
          <form
            onSubmit={handleCreateOrg}
            className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
          >
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">
                Legal Entity Name
              </span>
              <input
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="e.g. Acme Financial EU"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">
                Jurisdiction
              </span>
              <input
                type="text"
                value={orgJurisdiction}
                onChange={(e) => setOrgJurisdiction(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600">
                Primary Sector
              </span>
              <input
                type="text"
                value={orgSector}
                onChange={(e) => setOrgSector(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </label>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Organisation
            </button>
          </form>
        </section>
      </div>
    );
  }

  // RBAC mode
  const allRoles = Object.keys(WORKSPACE_ROLE_LABELS) as WorkspaceRole[];
  const allPerms = Object.keys(PERMISSION_LABELS);

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Users & Role Permissions (RBAC Matrix)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Define team assignments and preview role-based permissions. Note:
              enforcement in this local workspace is client-side preview only;
              cryptographic sign-in and server-enforced access control require
              an identity provider (SSO / OIDC or Firebase Auth).
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
            <span>Preview role:</span>
            <select
              value={activeRole}
              onChange={(e) =>
                onSelectActiveRole(e.target.value as WorkspaceRole)
              }
              className="px-2.5 py-1.5 text-xs font-medium text-slate-900 border border-slate-300 rounded-md bg-white"
            >
              {allRoles.map((r) => (
                <option key={r} value={r}>
                  {WORKSPACE_ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-3 whitespace-nowrap">Permission</th>
                {allRoles.map((r) => (
                  <th
                    key={r}
                    className={`py-2.5 px-3 text-center whitespace-nowrap ${
                      r === activeRole ? "bg-slate-200/70 text-slate-900" : ""
                    }`}
                  >
                    {WORKSPACE_ROLE_LABELS[r]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {allPerms.map((perm) => (
                <tr key={perm}>
                  <td className="py-2 px-3 font-medium text-slate-800 whitespace-nowrap">
                    {PERMISSION_LABELS[perm]}
                  </td>
                  {allRoles.map((r) => {
                    const allowed =
                      WORKSPACE_ROLE_PERMISSIONS[r].includes(perm);
                    return (
                      <td
                        key={r}
                        className={`py-2 px-3 text-center font-mono ${
                          r === activeRole ? "bg-slate-50" : ""
                        } ${allowed ? "text-emerald-700 font-semibold" : "text-slate-300"}`}
                      >
                        {allowed ? "Allow" : "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-slate-700" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900">
            Workspace Team Directory
          </h3>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Member</th>
                <th className="py-2.5 px-4">Organisation</th>
                <th className="py-2.5 px-4">Assigned Role</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-slate-900">{m.name}</div>
                    <div className="text-xs text-slate-500 font-mono">
                      {m.email}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">
                    {m.organisation}
                  </td>
                  <td className="py-2.5 px-4">
                    <select
                      value={m.role}
                      onChange={(e) =>
                        onUpdateMemberRole(
                          m.id,
                          e.target.value as WorkspaceRole
                        )
                      }
                      className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      {allRoles.map((r) => (
                        <option key={r} value={r}>
                          {WORKSPACE_ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      aria-label={`Remove ${m.name}`}
                      onClick={() => onDeleteMember(m.id)}
                      className="text-slate-400 hover:text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
              {members.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="py-6 px-4 text-center text-xs text-slate-500"
                  >
                    No team members registered in this workspace.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {memberError && <p className="text-xs text-red-700">{memberError}</p>}
        <form
          onSubmit={handleCreateMember}
          className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
        >
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Name</span>
            <input
              type="text"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder="Full name"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Email</span>
            <input
              type="email"
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="user@company.eu"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">
              Organisation
            </span>
            <select
              value={memberOrg}
              onChange={(e) => setMemberOrg(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="All Organisations">All Organisations</option>
              {organisations.map((o) => (
                <option key={o.id} value={o.name}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-600">Role</span>
            <select
              value={memberRole}
              onChange={(e) => setMemberRole(e.target.value as WorkspaceRole)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {allRoles.map((r) => (
                <option key={r} value={r}>
                  {WORKSPACE_ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Add Member
          </button>
        </form>
      </section>
    </div>
  );
}

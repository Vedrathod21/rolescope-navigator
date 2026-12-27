import React, { useEffect, useState } from "react";
import { Lock, LogOut, ShieldCheck, UserPlus, X } from "lucide-react";
import { WORKSPACE_ROLE_LABELS, type WorkspaceRole } from "../types.js";

export interface AuthUserInfo {
  id: string;
  org_id: string;
  organisation_name: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  active: boolean;
  created_at: string;
}

interface AuthStatus {
  configured: boolean;
  has_env_passcode: boolean;
  admin_claimed_at: string | null;
  store_mode: "atomic_json_file" | "in_memory";
  vault_key_mode: "env" | "ephemeral_memory";
}

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  token: string | null;
  user: AuthUserInfo | null;
  permissions: string[];
  onAuthenticated: (payload: {
    token: string;
    user: AuthUserInfo;
    permissions: string[];
  }) => void;
  onSignedOut: () => void;
  onNotify: (message: string) => void;
}

export function AuthModal({
  open,
  onClose,
  token,
  user,
  permissions,
  onAuthenticated,
  onSignedOut,
  onNotify,
}: AuthModalProps) {
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [usePasscode, setUsePasscode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Bootstrap form
  const [orgName, setOrgName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passcode, setPasscode] = useState("");

  // Team member creation (org_admin only)
  const [members, setMembers] = useState<AuthUserInfo[]>([]);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<WorkspaceRole>("compliance_officer");

  useEffect(() => {
    if (!open) return;
    setError(null);
    fetch("/api/auth/status")
      .then((res) => res.json())
      .then((data: AuthStatus) => {
        setStatus(data);
        if (data.has_env_passcode) setUsePasscode(true);
      })
      .catch(() => setError("Unable to load authentication status."));
  }, [open]);

  useEffect(() => {
    if (!open || !token || !permissions.includes("manage_org")) {
      setMembers([]);
      return;
    }
    fetch("/api/auth/users", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : { users: [] }))
      .then((data: { users?: AuthUserInfo[] }) => setMembers(data.users ?? []))
      .catch(() => setMembers([]));
  }, [open, token, permissions]);

  if (!open) return null;

  async function handleBootstrap(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_name: orgName.trim(),
          name: adminName.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: AuthUserInfo;
        permissions?: string[];
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error || "Administrator setup failed.");
      }
      onAuthenticated({
        token: data.token,
        user: data.user,
        permissions: data.permissions ?? [],
      });
      setPassword("");
      onNotify("Workspace administrator claimed. Server-enforced RBAC active.");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Setup failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = usePasscode
        ? { passcode }
        : { email: email.trim(), password };
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: AuthUserInfo;
        permissions?: string[];
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error || "Invalid credentials.");
      }
      onAuthenticated({
        token: data.token,
        user: data.user,
        permissions: data.permissions ?? [],
      });
      setPassword("");
      setPasscode("");
      onNotify(`Signed in as ${data.user.name}.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    if (token) {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
    onSignedOut();
    onNotify("Signed out. Session token cleared from memory.");
    onClose();
  }

  async function handleCreateMember(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim(),
          password: newPassword,
          role: newRole,
        }),
      });
      const data = (await res.json()) as { user?: AuthUserInfo; error?: string };
      if (!res.ok || !data.user) {
        throw new Error(data.error || "Failed to add workspace member.");
      }
      setMembers((prev) => [...prev, data.user!]);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      onNotify(`Provisioned "${data.user.name}" (${data.user.role}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add member.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg max-h-[90vh] overflow-y-auto">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-slate-700" aria-hidden="true" />
            <h2
              id="auth-modal-title"
              className="text-sm font-semibold text-slate-900"
            >
              {user
                ? "Workspace Session & Access"
                : status && !status.configured
                  ? "First-Run Administrator Setup"
                  : "Sign In to Persistent Workspace"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account dialog"
            className="p-1 text-slate-500 hover:text-slate-900"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {error && (
            <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-md p-3">
              {error}
            </div>
          )}

          {status && (
            <div className="grid grid-cols-2 gap-3 text-xs border border-slate-200 rounded-md p-3 bg-slate-50">
              <div>
                <span className="text-slate-500 block">Server Store</span>
                <span className="font-mono font-medium text-slate-900">
                  {status.store_mode === "atomic_json_file"
                    ? "Persistent JSON"
                    : "In-Memory"}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Vault Encryption Key</span>
                <span className="font-mono font-medium text-slate-900">
                  {status.vault_key_mode === "env"
                    ? "Configured (ENV)"
                    : "Ephemeral (Session)"}
                </span>
              </div>
            </div>
          )}

          {status?.vault_key_mode === "ephemeral_memory" && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-3">
              No <span className="font-mono">EVIDENCE_VAULT_KEY</span> is configured.
              Files encrypted during this run use an in-memory key and will not be
              decryptable after a server restart.
            </p>
          )}

          {user ? (
            <div className="space-y-5">
              <div className="border border-slate-200 rounded-md p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {user.name}
                    </p>
                    <p className="text-xs text-slate-500 font-mono">{user.email}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-slate-100 px-2 py-1 rounded">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    {WORKSPACE_ROLE_LABELS[user.role]}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Organisation:{" "}
                  <span className="font-semibold text-slate-900">
                    {user.organisation_name}
                  </span>
                </p>
                <p className="text-[11px] font-mono text-slate-500">
                  Permissions: {permissions.join(", ") || "none"}
                </p>
                <p className="text-[11px] text-slate-500">
                  Session token is held strictly in browser memory and clears on reload or sign-out.
                </p>
              </div>

              {permissions.includes("manage_org") && (
                <div className="space-y-3 border-t border-slate-200 pt-4">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Organisation Members ({members.length})
                  </h3>
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                    {members.map((m) => (
                      <div
                        key={m.id}
                        className="px-3 py-2 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-medium text-slate-900">{m.name}</p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {m.email}
                          </p>
                        </div>
                        <span className="text-slate-600">
                          {WORKSPACE_ROLE_LABELS[m.role]}
                        </span>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleCreateMember} className="space-y-2.5 pt-2">
                    <p className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add Team Account
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Full name"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                      />
                      <input
                        type="email"
                        required
                        placeholder="work@org.eu"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        className="px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="password"
                        required
                        minLength={8}
                        placeholder="Password (min 8 chars)"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                      />
                      <select
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value as WorkspaceRole)}
                        className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        {Object.entries(WORKSPACE_ROLE_LABELS).map(([roleKey, label]) => (
                          <option key={roleKey} value={roleKey}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60"
                    >
                      {busy ? "Creating..." : "Create Member Account"}
                    </button>
                  </form>
                </div>
              )}

              <div className="flex justify-end border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : status && !status.configured ? (
            <form onSubmit={handleBootstrap} className="space-y-3">
              <p className="text-xs text-slate-600">
                No administrator account has been claimed yet. Complete this one-time
                setup to activate server-enforced RBAC, tenant-isolated persistence,
                and the AES-256-GCM encrypted evidence vault. Setup locks automatically
                once claimed.
              </p>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  Organisation Name *
                </span>
                <input
                  type="text"
                  required
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g. Cloud Dynasty EU"
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  Administrator Name *
                </span>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder="Your name"
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Email *</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@organisation.eu"
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  Password (minimum 8 characters) *
                </span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60"
              >
                {busy ? "Configuring..." : "Claim Workspace Administrator"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-3">
              {status?.has_env_passcode && (
                <div className="flex gap-2 pb-1">
                  <button
                    type="button"
                    onClick={() => setUsePasscode(true)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border ${
                      usePasscode
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-300"
                    }`}
                  >
                    Admin Passcode
                  </button>
                  <button
                    type="button"
                    onClick={() => setUsePasscode(false)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border ${
                      !usePasscode
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-300"
                    }`}
                  >
                    Member Email
                  </button>
                </div>
              )}

              {usePasscode && status?.has_env_passcode ? (
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">
                    Configured Admin Passcode *
                  </span>
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </label>
              ) : (
                <>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700">
                      Email *
                    </span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700">
                      Password *
                    </span>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </label>
                </>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60"
              >
                {busy ? "Signing in..." : "Sign In"}
              </button>
              <p className="text-[11px] text-slate-500">
                Public classification, comparison, stress lab, and report exports
                remain available without signing in. Sign in enables server-side
                tenant persistence and the encrypted evidence vault.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

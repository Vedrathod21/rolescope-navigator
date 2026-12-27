/**
 * ROLESCOPE NAVIGATOR — Persistent Multi-Tenant Workspace Store
 * Atomic JSON file repository (zero external database dependencies) supporting
 * organisation-scoped deployments, evidence records, compliance tasks, users,
 * and first-run administrator credential hash persistence.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export type StoreWorkspaceRole =
  | "org_admin"
  | "legal_counsel"
  | "compliance_officer"
  | "ai_engineer"
  | "auditor_readonly";

export interface StoredOrganisation {
  id: string;
  name: string;
  jurisdiction: string;
  sector: string;
  created_at: string;
}

export interface StoredUser {
  id: string;
  org_id: string;
  organisation_name: string;
  name: string;
  email: string;
  role: StoreWorkspaceRole;
  password_hash: string;
  active: boolean;
  created_at: string;
}

export interface SafeUser {
  id: string;
  org_id: string;
  organisation_name: string;
  name: string;
  email: string;
  role: StoreWorkspaceRole;
  active: boolean;
  created_at: string;
}

export interface StoredDeployment {
  id: string;
  org_id: string;
  organisation_name: string;
  system_name: string;
  version_number: number;
  saved_at: string;
  created_by: string;
  context: Record<string, unknown>;
  result: Record<string, unknown>;
  markdown: string;
}

export interface StoredTask {
  id: string;
  org_id: string;
  deployment_id: string;
  deployment_name: string;
  title: string;
  article: string;
  priority: "critical" | "high" | "medium" | "low";
  status: "todo" | "in_progress" | "review" | "done";
  assignee: string;
  due_date: string;
  description: string;
  reviewer_comment: string;
  created_at: string;
  updated_at: string;
}

export interface StoredEvidence {
  id: string;
  org_id: string;
  organisation_name: string;
  deployment_name: string;
  title: string;
  category: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  external_url: string;
  linked_rules: string[];
  status: "pending" | "verified" | "rejected";
  vault_id: string | null;
  uploaded_by: string;
  uploaded_at: string;
  notes: string;
}

interface WorkspaceStoreSchema {
  schema_version: number;
  admin_credential_hash: string | null;
  admin_claimed_at: string | null;
  organisations: StoredOrganisation[];
  users: StoredUser[];
  deployments: StoredDeployment[];
  tasks: StoredTask[];
  evidence: StoredEvidence[];
}

const EMPTY_STORE: WorkspaceStoreSchema = {
  schema_version: 1,
  admin_credential_hash: null,
  admin_claimed_at: null,
  organisations: [],
  users: [],
  deployments: [],
  tasks: [],
  evidence: [],
};

export function toSafeUser(user: StoredUser): SafeUser {
  return {
    id: user.id,
    org_id: user.org_id,
    organisation_name: user.organisation_name,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
    created_at: user.created_at,
  };
}

export class WorkspaceStore {
  private readonly filePath: string | null;
  private state: WorkspaceStoreSchema;

  constructor(storePath?: string) {
    this.filePath = storePath ? path.resolve(storePath) : null;
    this.state = this.load();
  }

  public isPersistent(): boolean {
    return this.filePath !== null;
  }

  public getStoreMode(): "atomic_json_file" | "in_memory" {
    return this.filePath ? "atomic_json_file" : "in_memory";
  }

  private load(): WorkspaceStoreSchema {
    if (!this.filePath || !fs.existsSync(this.filePath)) {
      return structuredClone(EMPTY_STORE);
    }
    try {
      const raw = fs.readFileSync(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as Partial<WorkspaceStoreSchema>;
      return {
        schema_version: 1,
        admin_credential_hash:
          typeof parsed.admin_credential_hash === "string"
            ? parsed.admin_credential_hash
            : null,
        admin_claimed_at:
          typeof parsed.admin_claimed_at === "string"
            ? parsed.admin_claimed_at
            : null,
        organisations: Array.isArray(parsed.organisations) ? parsed.organisations : [],
        users: Array.isArray(parsed.users) ? parsed.users : [],
        deployments: Array.isArray(parsed.deployments) ? parsed.deployments : [],
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        evidence: Array.isArray(parsed.evidence) ? parsed.evidence : [],
      };
    } catch {
      return structuredClone(EMPTY_STORE);
    }
  }

  private flush(): void {
    if (!this.filePath) return;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmpPath = `${this.filePath}.${crypto.randomUUID()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), {
        encoding: "utf8",
        mode: 0o600,
      });
      fs.renameSync(tmpPath, this.filePath);
    } catch {
      // Keep running with in-memory state if filesystem is read-only
    }
  }

  // --- Admin claim state ---

  public getAdminCredentialHash(): string | null {
    return this.state.admin_credential_hash;
  }

  public getAdminClaimedAt(): string | null {
    return this.state.admin_claimed_at;
  }

  public claimInitialAdmin(input: {
    orgName: string;
    jurisdiction?: string;
    sector?: string;
    adminName: string;
    adminEmail: string;
    passwordHash: string;
  }): { organisation: StoredOrganisation; user: StoredUser } {
    if (this.state.admin_credential_hash) {
      throw new Error("ADMIN_ALREADY_CLAIMED");
    }
    const now = new Date().toISOString();
    const org: StoredOrganisation = {
      id: `org-${crypto.randomUUID().slice(0, 12)}`,
      name: input.orgName.trim().slice(0, 120),
      jurisdiction: (input.jurisdiction || "EU").trim().slice(0, 60),
      sector: (input.sector || "Enterprise").trim().slice(0, 80),
      created_at: now,
    };
    const user: StoredUser = {
      id: `usr-${crypto.randomUUID().slice(0, 12)}`,
      org_id: org.id,
      organisation_name: org.name,
      name: input.adminName.trim().slice(0, 100),
      email: input.adminEmail.trim().toLowerCase().slice(0, 160),
      role: "org_admin",
      password_hash: input.passwordHash,
      active: true,
      created_at: now,
    };

    this.state.admin_credential_hash = input.passwordHash;
    this.state.admin_claimed_at = now;
    this.state.organisations.push(org);
    this.state.users.push(user);
    this.flush();
    return { organisation: org, user };
  }

  // --- Organisations ---

  public listOrganisations(orgId?: string): StoredOrganisation[] {
    if (orgId) {
      return this.state.organisations.filter((o) => o.id === orgId);
    }
    return [...this.state.organisations];
  }

  public getOrganisationById(id: string): StoredOrganisation | undefined {
    return this.state.organisations.find((o) => o.id === id);
  }

  public createOrganisation(input: {
    name: string;
    jurisdiction?: string;
    sector?: string;
  }): StoredOrganisation {
    const org: StoredOrganisation = {
      id: `org-${crypto.randomUUID().slice(0, 12)}`,
      name: input.name.trim().slice(0, 120),
      jurisdiction: (input.jurisdiction || "EU").trim().slice(0, 60),
      sector: (input.sector || "General").trim().slice(0, 80),
      created_at: new Date().toISOString(),
    };
    this.state.organisations.push(org);
    this.flush();
    return org;
  }

  public deleteOrganisation(id: string): boolean {
    const prev = this.state.organisations.length;
    this.state.organisations = this.state.organisations.filter((o) => o.id !== id);
    if (this.state.organisations.length === prev) return false;
    this.state.users = this.state.users.filter((u) => u.org_id !== id);
    this.state.deployments = this.state.deployments.filter((d) => d.org_id !== id);
    this.state.tasks = this.state.tasks.filter((t) => t.org_id !== id);
    this.state.evidence = this.state.evidence.filter((e) => e.org_id !== id);
    this.flush();
    return true;
  }

  // --- Users ---

  public findUserByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email === normalized);
  }

  public findUserById(id: string): StoredUser | undefined {
    return this.state.users.find((u) => u.id === id);
  }

  public listUsersByOrg(orgId: string): SafeUser[] {
    return this.state.users
      .filter((u) => u.org_id === orgId)
      .map(toSafeUser);
  }

  public listAllUsers(): SafeUser[] {
    return this.state.users.map(toSafeUser);
  }

  public createUser(input: {
    org_id: string;
    organisation_name: string;
    name: string;
    email: string;
    role: StoreWorkspaceRole;
    password_hash: string;
  }): StoredUser {
    const normalizedEmail = input.email.trim().toLowerCase();
    if (this.state.users.some((u) => u.email === normalizedEmail)) {
      throw new Error("EMAIL_EXISTS");
    }
    const user: StoredUser = {
      id: `usr-${crypto.randomUUID().slice(0, 12)}`,
      org_id: input.org_id,
      organisation_name: input.organisation_name.slice(0, 120),
      name: input.name.trim().slice(0, 100),
      email: normalizedEmail.slice(0, 160),
      role: input.role,
      password_hash: input.password_hash,
      active: true,
      created_at: new Date().toISOString(),
    };
    this.state.users.push(user);
    this.flush();
    return user;
  }

  // --- Deployments (org-scoped) ---

  public listDeployments(orgId: string): StoredDeployment[] {
    return this.state.deployments.filter((d) => d.org_id === orgId);
  }

  public getDeployment(id: string, orgId: string): StoredDeployment | undefined {
    return this.state.deployments.find((d) => d.id === id && d.org_id === orgId);
  }

  public saveDeployment(dep: Omit<StoredDeployment, "id" | "version_number" | "saved_at">): StoredDeployment {
    const prior = this.state.deployments.filter(
      (d) =>
        d.org_id === dep.org_id &&
        d.system_name.toLowerCase() === dep.system_name.toLowerCase()
    ).length;
    const saved: StoredDeployment = {
      ...dep,
      id: `dep-${crypto.randomUUID().slice(0, 12)}`,
      version_number: prior + 1,
      saved_at: new Date().toISOString(),
    };
    this.state.deployments.unshift(saved);
    this.flush();
    return saved;
  }

  public deleteDeployment(id: string, orgId: string): boolean {
    const prev = this.state.deployments.length;
    this.state.deployments = this.state.deployments.filter(
      (d) => !(d.id === id && d.org_id === orgId)
    );
    if (this.state.deployments.length === prev) return false;
    this.flush();
    return true;
  }

  // --- Tasks (org-scoped) ---

  public listTasks(orgId: string): StoredTask[] {
    return this.state.tasks.filter((t) => t.org_id === orgId);
  }

  public createTask(
    task: Omit<StoredTask, "id" | "created_at" | "updated_at">
  ): StoredTask {
    const now = new Date().toISOString();
    const record: StoredTask = {
      ...task,
      id: `tsk-${crypto.randomUUID().slice(0, 12)}`,
      created_at: now,
      updated_at: now,
    };
    this.state.tasks.unshift(record);
    this.flush();
    return record;
  }

  public updateTask(
    id: string,
    orgId: string,
    patch: Partial<Pick<StoredTask, "status" | "priority" | "assignee" | "due_date" | "reviewer_comment" | "title">>
  ): StoredTask | null {
    const target = this.state.tasks.find((t) => t.id === id && t.org_id === orgId);
    if (!target) return null;
    if (patch.status) target.status = patch.status;
    if (patch.priority) target.priority = patch.priority;
    if (typeof patch.assignee === "string") target.assignee = patch.assignee.slice(0, 100);
    if (typeof patch.due_date === "string") target.due_date = patch.due_date.slice(0, 40);
    if (typeof patch.reviewer_comment === "string") {
      target.reviewer_comment = patch.reviewer_comment.slice(0, 1000);
    }
    if (typeof patch.title === "string" && patch.title.trim()) {
      target.title = patch.title.trim().slice(0, 160);
    }
    target.updated_at = new Date().toISOString();
    this.flush();
    return target;
  }

  public deleteTask(id: string, orgId: string): boolean {
    const prev = this.state.tasks.length;
    this.state.tasks = this.state.tasks.filter(
      (t) => !(t.id === id && t.org_id === orgId)
    );
    if (this.state.tasks.length === prev) return false;
    this.flush();
    return true;
  }

  // --- Evidence (org-scoped) ---

  public listEvidence(orgId: string): StoredEvidence[] {
    return this.state.evidence.filter((e) => e.org_id === orgId);
  }

  public getEvidenceById(id: string): StoredEvidence | undefined {
    return this.state.evidence.find((e) => e.id === id);
  }

  public getEvidenceByVaultId(vaultId: string): StoredEvidence | undefined {
    return this.state.evidence.find((e) => e.vault_id === vaultId);
  }

  public createEvidence(
    record: Omit<StoredEvidence, "id" | "uploaded_at">
  ): StoredEvidence {
    const created: StoredEvidence = {
      ...record,
      id: `evd-${crypto.randomUUID().slice(0, 12)}`,
      uploaded_at: new Date().toISOString(),
    };
    this.state.evidence.unshift(created);
    this.flush();
    return created;
  }

  public updateEvidenceStatus(
    id: string,
    orgId: string,
    status: "pending" | "verified" | "rejected"
  ): StoredEvidence | null {
    const target = this.state.evidence.find((e) => e.id === id && e.org_id === orgId);
    if (!target) return null;
    target.status = status;
    this.flush();
    return target;
  }

  public deleteEvidence(id: string, orgId: string): StoredEvidence | null {
    const idx = this.state.evidence.findIndex((e) => e.id === id && e.org_id === orgId);
    if (idx === -1) return null;
    const [removed] = this.state.evidence.splice(idx, 1);
    this.flush();
    return removed;
  }
}

/**
 * ROLESCOPE NAVIGATOR — Server-Side Authentication, Sessions & RBAC
 * - Password hashing via Node crypto.scryptSync with random 16-byte salt & timingSafeEqual.
 * - Opaque Bearer tokens kept strictly in server memory (12h TTL); clients keep tokens in JS memory only.
 * - Supports env override ADMIN_PASSCODE or one-time first-run admin setup claim.
 * - Enforces role permissions and strict organisation-level tenant isolation on every protected route.
 */

import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { SafeUser, StoreWorkspaceRole, WorkspaceStore } from "./store.js";

export type Permission =
  | "manage_org"
  | "classify"
  | "edit_tasks"
  | "verify_evidence"
  | "upload_evidence"
  | "update_assigned_tasks"
  | "signoff_review"
  | "export_reports"
  | "view_registry"
  | "view_audit";

export const ROLE_PERMISSIONS: Record<StoreWorkspaceRole, Set<Permission>> = {
  org_admin: new Set([
    "manage_org",
    "classify",
    "edit_tasks",
    "verify_evidence",
    "upload_evidence",
    "update_assigned_tasks",
    "signoff_review",
    "export_reports",
    "view_registry",
    "view_audit",
  ]),
  legal_counsel: new Set([
    "classify",
    "signoff_review",
    "verify_evidence",
    "upload_evidence",
    "export_reports",
    "view_registry",
    "view_audit",
  ]),
  compliance_officer: new Set([
    "classify",
    "edit_tasks",
    "verify_evidence",
    "upload_evidence",
    "export_reports",
    "view_registry",
    "view_audit",
  ]),
  ai_engineer: new Set([
    "classify",
    "upload_evidence",
    "update_assigned_tasks",
    "view_registry",
  ]),
  auditor_readonly: new Set([
    "view_registry",
    "view_audit",
    "export_reports",
  ]),
};

export interface AuthSession {
  token: string;
  user: SafeUser;
  is_env_admin: boolean;
  created_at: number;
  expires_at: number;
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthSession;
}

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const SCRYPT_KEYLEN = 64;

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, SCRYPT_KEYLEN).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(plain: string, stored: string): boolean {
  if (!stored || !stored.startsWith("scrypt$")) return false;
  const parts = stored.split("$");
  if (parts.length !== 3) return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  try {
    const expected = Buffer.from(hexHash, "hex");
    const candidate = crypto.scryptSync(plain, salt, expected.length);
    if (expected.length !== candidate.length) return false;
    return crypto.timingSafeEqual(expected, candidate);
  } catch {
    return false;
  }
}

export function constantTimeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    // Burn comparable time before returning false
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isValidRole(value: unknown): value is StoreWorkspaceRole {
  return (
    value === "org_admin" ||
    value === "legal_counsel" ||
    value === "compliance_officer" ||
    value === "ai_engineer" ||
    value === "auditor_readonly"
  );
}

export function hasPermission(role: StoreWorkspaceRole, perm: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(perm) ?? false;
}

export class AuthService {
  private readonly store: WorkspaceStore;
  private readonly sessions = new Map<string, AuthSession>();
  private readonly envPasscode: string | null;

  constructor(store: WorkspaceStore) {
    this.store = store;
    const raw = process.env.ADMIN_PASSCODE?.trim() ?? "";
    this.envPasscode = raw.length > 0 ? raw : null;
  }

  public hasEnvPasscode(): boolean {
    return this.envPasscode !== null;
  }

  public isConfigured(): boolean {
    return this.envPasscode !== null || Boolean(this.store.getAdminCredentialHash());
  }

  public verifyEnvPasscode(candidate: string): boolean {
    if (!this.envPasscode || !candidate) return false;
    return constantTimeEqualString(candidate, this.envPasscode);
  }

  public createSession(user: SafeUser, isEnvAdmin = false): AuthSession {
    const token = crypto.randomBytes(32).toString("base64url");
    const now = Date.now();
    const session: AuthSession = {
      token,
      user,
      is_env_admin: isEnvAdmin,
      created_at: now,
      expires_at: now + SESSION_TTL_MS,
    };
    this.sessions.set(token, session);
    return session;
  }

  public getSession(token: string | null | undefined): AuthSession | null {
    if (!token) return null;
    const session = this.sessions.get(token);
    if (!session) return null;
    if (Date.now() > session.expires_at) {
      this.sessions.delete(token);
      return null;
    }
    return session;
  }

  public revokeSession(token: string | null | undefined): void {
    if (!token) return;
    this.sessions.delete(token);
  }

  public extractBearerToken(req: Request): string | null {
    const header = req.headers.authorization;
    if (!header || typeof header !== "string") return null;
    const match = header.match(/^Bearer\s+([A-Za-z0-9\-_]+)$/);
    return match ? match[1] : null;
  }

  public requireAuth = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    const token = this.extractBearerToken(req);
    const session = this.getSession(token);
    if (!session) {
      res.status(401).json({
        error: "Authentication required. Provide a valid Bearer session token.",
      });
      return;
    }
    req.auth = session;
    next();
  };

  public requirePermission(permission: Permission) {
    return (
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ): void => {
      if (!req.auth) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      if (!hasPermission(req.auth.user.role, permission)) {
        res.status(403).json({
          error: `Role "${req.auth.user.role}" does not have permission "${permission}".`,
        });
        return;
      }
      next();
    };
  }

  /**
   * Resolves the organisation scope for tenant-isolated queries.
   * Non-platform users are strictly locked to their own organisation ID;
   * attempting to query another org returns null (caller responds 403).
   */
  public resolveOrgScope(
    session: AuthSession,
    requestedOrgId?: string | null
  ): string | null {
    const requested = requestedOrgId?.trim();
    if (!requested || requested === session.user.org_id) {
      return session.user.org_id;
    }
    if (session.is_env_admin) {
      return requested;
    }
    return null;
  }
}

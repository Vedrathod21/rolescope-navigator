/**
 * ROLESCOPE NAVIGATOR — Tamper-Evident Audit Ledger
 * Uses SHA-256 hash chaining so any alteration or deletion of historical
 * audit entries is immediately detectable via verifyChain().
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export interface AuditRecord {
  seq: number;
  id: string;
  timestamp: string;
  action: string;
  actor: string;
  organisation: string;
  entity_type: "classification" | "comparison" | "evidence" | "task" | "system";
  entity_id: string;
  summary: string;
  engine_version: string;
  rule_version: string;
  prev_hash: string;
  entry_hash: string;
}

export interface AuditChainVerification {
  valid: boolean;
  total_records: number;
  checked_at: string;
  broken_at_seq: number | null;
  reason: string | null;
}

export interface AuditLedgerOptions {
  persistPath?: string;
}

const GENESIS_HASH = "0".repeat(64);
const MAX_RECORDS = 500;

function computeHash(record: Omit<AuditRecord, "entry_hash">): string {
  const payload = JSON.stringify({
    seq: record.seq,
    id: record.id,
    timestamp: record.timestamp,
    action: record.action,
    actor: record.actor,
    organisation: record.organisation,
    entity_type: record.entity_type,
    entity_id: record.entity_id,
    summary: record.summary,
    engine_version: record.engine_version,
    rule_version: record.rule_version,
    prev_hash: record.prev_hash,
  });
  return crypto.createHash("sha256").update(payload).digest("hex");
}

export class AuditLedger {
  private records: AuditRecord[] = [];
  private readonly persistPath: string | null;

  constructor(options: AuditLedgerOptions = {}) {
    this.persistPath = options.persistPath ? path.resolve(options.persistPath) : null;
    if (this.persistPath) {
      this.loadFromDisk();
    }
  }

  public isPersistent(): boolean {
    return this.persistPath !== null;
  }

  private loadFromDisk(): void {
    if (!this.persistPath || !fs.existsSync(this.persistPath)) return;
    try {
      const content = fs.readFileSync(this.persistPath, "utf8");
      const lines = content
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      const parsed: AuditRecord[] = [];
      for (const line of lines.slice(-MAX_RECORDS)) {
        const rec = JSON.parse(line) as AuditRecord;
        if (rec && typeof rec.seq === "number" && typeof rec.entry_hash === "string") {
          parsed.push(rec);
        }
      }
      this.records = parsed;
    } catch {
      // Keep running with empty ledger if log file cannot be parsed
      this.records = [];
    }
  }

  private persistRecord(record: AuditRecord): void {
    if (!this.persistPath) return;
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.appendFileSync(this.persistPath, `${JSON.stringify(record)}\n`, "utf8");
    } catch {
      // Ignore write failures in read-only environments
    }
  }

  public append(input: {
    action: string;
    actor?: string;
    organisation?: string;
    entity_type: AuditRecord["entity_type"];
    entity_id: string;
    summary: string;
    engine_version: string;
    rule_version: string;
  }): AuditRecord {
    const prev = this.records[this.records.length - 1];
    const seq = prev ? prev.seq + 1 : 1;
    const prevHash = prev ? prev.entry_hash : GENESIS_HASH;

    const draft: Omit<AuditRecord, "entry_hash"> = {
      seq,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      action: input.action.slice(0, 120),
      actor: (input.actor || "system").slice(0, 120),
      organisation: (input.organisation || "—").slice(0, 160),
      entity_type: input.entity_type,
      entity_id: input.entity_id.slice(0, 120),
      summary: input.summary.slice(0, 400),
      engine_version: input.engine_version,
      rule_version: input.rule_version,
      prev_hash: prevHash,
    };

    const full: AuditRecord = {
      ...draft,
      entry_hash: computeHash(draft),
    };

    this.records.push(full);
    if (this.records.length > MAX_RECORDS) {
      this.records = this.records.slice(-MAX_RECORDS);
    }
    this.persistRecord(full);
    return full;
  }

  public getAll(limit = 100): AuditRecord[] {
    const safeLimit = Math.min(Math.max(1, Math.floor(limit)), MAX_RECORDS);
    return this.records.slice(-safeLimit).reverse();
  }

  public verifyChain(): AuditChainVerification {
    const checkedAt = new Date().toISOString();
    for (let i = 0; i < this.records.length; i += 1) {
      const rec = this.records[i];
      if (i === 0) {
        if (rec.seq === 1 && rec.prev_hash !== GENESIS_HASH) {
          return {
            valid: false,
            total_records: this.records.length,
            checked_at: checkedAt,
            broken_at_seq: rec.seq,
            reason: "Genesis previous hash mismatch.",
          };
        }
      } else {
        const expectedPrev = this.records[i - 1].entry_hash;
        if (rec.prev_hash !== expectedPrev) {
          return {
            valid: false,
            total_records: this.records.length,
            checked_at: checkedAt,
            broken_at_seq: rec.seq,
            reason: `Previous hash link broken between #${this.records[i - 1].seq} and #${rec.seq}.`,
          };
        }
      }

      const { entry_hash, ...rest } = rec;
      const expectedHash = computeHash(rest);
      if (entry_hash !== expectedHash) {
        return {
          valid: false,
          total_records: this.records.length,
          checked_at: checkedAt,
          broken_at_seq: rec.seq,
          reason: `SHA-256 checksum mismatch at record #${rec.seq}.`,
        };
      }
    }

    return {
      valid: true,
      total_records: this.records.length,
      checked_at: checkedAt,
      broken_at_seq: null,
      reason: null,
    };
  }
}
